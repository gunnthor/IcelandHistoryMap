"""Draws Iceland's fishing limits (1901-1975) and writes src/data/fishingLimitRings.ts.

One-off generator, kept so the lines can be checked or redrawn. Needs Python
with `shapely` and `pyproj`, and the modern zone as GeoJSON from Marine Regions:

  https://geo.vliz.be/geoserver/MarineRegions/wfs?service=WFS&version=1.0.0
    &request=GetFeature&typeName=eez&cql_filter=mrgid=5680&outputFormat=application/json

  python scripts/fishing-limits.py <eez.geojson> src/data/fishingLimitRings.ts

How each line is made
  1901  3 nm from the coast; bays narrower than 10 nm at the mouth closed
        (Anglo-Danish agreement, 24 June 1901). Coast: the land edge of the
        Marine Regions polygon.
  1952  4 nm  } from the straight baselines of the 1961 regulation, the
  1958  12 nm } earliest we have coordinates for. The 1952/1958 baselines lay
                slightly closer to shore on four stretches (1-2, 9-10, 29-30,
                31-32), which the 1961 exchange of notes straightened.
  1972  50 nm from the same baselines.
  1975  200 nm: the Marine Regions zone as it stands today, with the agreed
        boundaries towards Greenland and the Faroes. The 1975 regulation used
        equidistance there too.

Baselines: US Department of State, Limits in the Seas No. 34 (reprints the
Icelandic regulation of 11 March 1961). Regulation of 15 July 1975: FAOLEX ice1319.
Modern zone: Flanders Marine Institute (2023), Maritime Boundaries v12, CC BY 4.0,
https://doi.org/10.14284/632
"""
import json
import sys

import numpy as np
import shapely
from pyproj import Transformer
from shapely.geometry import Point, Polygon, shape
from shapely.ops import unary_union

NM = 1852.0

# (name, lat deg, lat min, lon deg W, lon min) - regulation of 11 March 1961, art. 1.
BASE = [
    ('Horn', 66, 27.4, 22, 24.5), ('Asbudarrif', 66, 8.1, 20, 11.2), ('Siglunes', 66, 11.9, 18, 50.1),
    ('Flatey', 66, 10.3, 17, 50.5), ('Lagey', 66, 17.8, 17, 7.0), ('Raudinupur', 66, 30.7, 16, 32.5),
    ('Rifstangi', 66, 32.3, 16, 11.9), ('Hraunhafnartangi', 66, 32.3, 16, 1.6), ('Langanes', 66, 22.6, 14, 32.0),
    ('Glettinganes', 65, 30.6, 13, 36.4), ('Nordfjardarhorn', 65, 10.0, 13, 31.0), ('Gerpir', 65, 4.7, 13, 29.8),
    ('Holmur', 64, 58.9, 13, 30.7), ('Setusker', 64, 57.7, 13, 31.6), ('Thursasker', 64, 54.1, 13, 36.9),
    ('Ystibodi', 64, 35.2, 14, 1.6), ('Selsker', 64, 32.8, 14, 7.1), ('Hvitingar', 64, 23.8, 14, 28.1),
    ('Stokksnes', 64, 14.1, 14, 58.5), ('Hrollaugseyjar', 64, 1.7, 15, 58.8), ('Tvisker', 63, 55.6, 16, 11.4),
    ('Ingolfshofdi', 63, 47.8, 16, 38.6), ('Hvalsiki', 63, 44.1, 17, 33.7), ('Medallandssandur I', 63, 32.4, 17, 56.0),
    ('Medallandssandur II', 63, 30.6, 18, 0.0), ('Myrnatangi', 63, 27.4, 18, 12.0), ('Kotlutangi', 63, 23.4, 18, 43.0),
    ('Lundadrangur', 63, 23.5, 19, 7.6), ('Geirfuglasker', 63, 19.0, 20, 30.1), ('Eldeyjardrangur', 63, 43.8, 22, 59.6),
    ('Geirfugladrangur', 63, 40.6, 23, 17.3), ('Skalasnagi', 64, 51.3, 24, 2.6), ('Bjargtangar', 65, 30.2, 24, 32.1),
    ('Kopanes', 65, 48.3, 24, 6.3), ('Bardi', 66, 3.7, 23, 47.6), ('Straumnes', 66, 25.7, 23, 8.5),
    ('Kogur', 66, 28.3, 22, 55.8), ('Horn W', 66, 27.9, 22, 28.5),
]
# Bjargtangar: the scan of the 1961 text reads 65 32.2 / 24 32.3; the 1979 act
# gives 65 30.2 / 24 32.1, which is where the cape is.
# Islands with a limit of their own (Grimsey comes from the coastline).
ISLETS = [('Kolbeinsey', 67, 7.5, 18, 36.0), ('Hvalbakur', 64, 35.8, 13, 16.7)]

to_m = Transformer.from_crs(4326, '+proj=laea +lat_0=65 +lon_0=-18.5 +ellps=WGS84', always_xy=True)


def project(g, direction='FORWARD'):
    return shapely.transform(g, lambda xy: np.column_stack(to_m.transform(xy[:, 0], xy[:, 1], direction=direction)))


def lonlat(p):
    return (-(p[3] + p[4] / 60), p[1] + p[2] / 60)


def main(src, out):
    eez = project(shape(json.load(open(src, encoding='utf-8'))['features'][0]['geometry']))
    polys = list(eez.geoms) if eez.geom_type == 'MultiPolygon' else [eez]
    lands = [Polygon(r) for p in polys for r in p.interiors]
    land = unary_union(lands)
    mainland = max(lands, key=lambda p: p.area)
    grimsey = [p for p in lands if p.distance(project(Point(-18.0, 66.54))) < 3000]
    assert grimsey

    base = project(Polygon([lonlat(p) for p in BASE]))
    assert base.is_valid
    own = [project(Point(lonlat(p))) for p in ISLETS] + grimsey
    inside = unary_union([base, land.intersection(base.buffer(1)), mainland])

    def straight(nm):
        return unary_union([inside.buffer(nm * NM, 64)] + [p.buffer(nm * NM, 64) for p in own])

    # Closing by half of 10 nm fills exactly the bays a 10 nm circle can't enter.
    bays = mainland.buffer(5 * NM, 32).buffer(-5 * NM, 32)
    zones = {
        1901: (unary_union([bays, land]).buffer(3 * NM, 32), 350),
        1952: (straight(4), 350),
        1958: (straight(12), 400),
        1972: (straight(50), 350),
        1975: (unary_union([eez, land]), 450),
    }
    prev = None
    rows = []
    for year, (z, tol) in zones.items():
        sea = z.difference(land).area / 1e6
        parts = list(z.geoms) if z.geom_type == 'MultiPolygon' else [z]
        rings = []
        for p in sorted(parts, key=lambda p: -p.area):
            s = Polygon(p.exterior).simplify(tol)
            g = project(s, 'INVERSE')
            rings.append([(round(y, 3), round(x, 3)) for x, y in g.exterior.coords][:-1])
        if prev is not None:
            print('   previous line outside this one:', round(prev.difference(z).area / 1e6), 'km2')
        print(year, 'sea km2', round(sea), 'rings', [len(r) for r in rings])
        prev = z
        rows.append((year, round(sea), rings))

    with open(out, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Generated by scripts/fishing-limits.py — do not edit by hand.\n')
        f.write('// Method and sources are described there. Outer edges as [lat, lng];\n')
        f.write('// sea areas quoted in fishingLimits.ts are measured from these shapes.\n')
        f.write('// 1975: Flanders Marine Institute (2023), Maritime Boundaries v12, CC BY 4.0.\n\n')
        f.write('export const LIMIT_RINGS: Record<number, [number, number][][]> = {\n')
        for year, _, rings in rows:
            body = ','.join('[' + ','.join(f'[{a:g},{b:g}]' for a, b in r) + ']' for r in rings)
            f.write(f'  {year}: [{body}],\n')
        f.write('};\n')
    print({y: k for y, k, _ in rows})


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
