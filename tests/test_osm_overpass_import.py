import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("osm_overpass_import", ROOT / "scripts" / "import_osm_overpass.py")
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class OSMOverpassImportTests(unittest.TestCase):
    def test_maps_common_travel_categories_and_preserves_provenance(self):
        document = {"elements": [
            {"type":"node","id":101,"lat":19.4,"lon":-99.1,"timestamp":"2026-12-30T00:00:00Z",
             "tags":{"amenity":"hospital","name":"Hospital Test","name:es":"Hospital de Prueba",
                     "addr:street":"Calle Uno","addr:housenumber":"12","addr:city":"Ciudad de México",
                     "ISO3166-1:alpha2":"MX","phone":"+52 55 0000 0000","opening_hours":"24/7"}},
            {"type":"way","id":202,"center":{"lat":19.41,"lon":-99.12},
             "tags":{"shop":"supermarket","name":"Mercado Central"}},
            {"type":"node","id":303,"lat":19.42,"lon":-99.13,
             "tags":{"amenity":"restaurant","cuisine":"halal","name":"Comida Halal"}},
            {"type":"node","id":404,"lat":19.43,"lon":-99.14,
             "tags":{"amenity":"restaurant","cuisine":"vegan","name":"Vegan Cafe"}},
            {"type":"node","id":505,"lat":19.44,"lon":-99.15,
             "tags":{"amenity":"pharmacy","name":"Farmacia"}},
            {"type":"node","id":606,"lat":19.45,"lon":-99.16,
             "tags":{"shop":"laundry","name":"Lavandería"}}
        ]}
        places = MODULE.convert(document)
        self.assertEqual(len(places), 6)
        by_id = {place["id"]: place for place in places}
        self.assertEqual(by_id["osm-node-101"]["category"], "hospital")
        self.assertEqual(by_id["osm-node-101"]["names"], ["Hospital de Prueba"])
        self.assertEqual(by_id["osm-node-101"]["address"], "12 Calle Uno")
        self.assertEqual(by_id["osm-node-101"]["country_code"], "MX")
        self.assertEqual(by_id["osm-way-202"]["category"], "supermarket")
        self.assertEqual(by_id["osm-node-303"]["category"], "halal")
        self.assertEqual(by_id["osm-node-404"]["category"], "vegan")
        self.assertEqual(by_id["osm-node-505"]["category"], "pharmacy")
        self.assertEqual(by_id["osm-node-606"]["category"], "laundry")
        self.assertEqual(by_id["osm-node-101"]["verification_status"], "source_reported")
        self.assertEqual(by_id["osm-node-101"]["license_id"], "odbl-1.0")

    def test_skips_unnamed_unknown_and_invalid_coordinate_elements(self):
        document = {"elements": [
            {"type":"node","id":1,"lat":0,"lon":0,"tags":{"amenity":"hospital"}},
            {"type":"node","id":2,"lat":100,"lon":0,"tags":{"amenity":"hospital","name":"Bad"}},
            {"type":"node","id":3,"lat":0,"lon":0,"tags":{"amenity":"unknown","name":"Unknown"}},
            {"type":"node","id":4,"lat":0,"lon":0,"tags":{"amenity":"hospital","name":"Valid"}}
        ]}
        places = MODULE.convert(document)
        self.assertEqual([place["id"] for place in places], ["osm-node-4"])

    def test_uses_center_for_ways_and_relations_and_deduplicates(self):
        element = {"type":"relation","id":8,"center":{"lat":10,"lon":20},
                   "tags":{"tourism":"hotel","name":"Hotel Test","name:fr":"Hôtel Test"}}
        places = MODULE.convert({"elements":[element,element]})
        self.assertEqual(len(places),1)
        self.assertEqual(places[0]["category"],"hotel")
        self.assertEqual(places[0]["names"],["Hôtel Test"])

    def test_rejects_non_overpass_document(self):
        with self.assertRaises(ValueError):
            MODULE.convert({"places":[]})


    def test_maps_airport_emergency_park_beach_and_ferry_categories(self):
        tags = [
            ({"aeroway":"aerodrome","name":"Airport"}, "airport"),
            ({"aeroway":"terminal","name":"Terminal"}, "airport_terminal"),
            ({"amenity":"fire_station","name":"Fire"}, "fire_station"),
            ({"leisure":"park","name":"Park"}, "park"),
            ({"natural":"beach","name":"Beach"}, "beach"),
            ({"amenity":"ferry_terminal","name":"Ferry"}, "ferry_terminal"),
        ]
        elements = [{"type":"node","id":i+1,"lat":19.4,"lon":-99.1,"tags":item[0]} for i,item in enumerate(tags)]
        places = MODULE.convert({"elements":elements})
        self.assertEqual([item["category"] for item in places], sorted([item[1] for item in tags], key=lambda value: f"osm-node-{[x[1] for x in tags].index(value)+1}"))

    def test_rejects_element_count_above_configured_limit(self):
        document = {"elements":[
            {"type":"node","id":1,"lat":1,"lon":1,"tags":{"amenity":"hospital","name":"A"}},
            {"type":"node","id":2,"lat":2,"lon":2,"tags":{"amenity":"hospital","name":"B"}},
        ]}
        with self.assertRaisesRegex(ValueError, "element count exceeds"):
            MODULE.convert(document, max_elements=1)

    def test_rejects_poi_count_above_configured_limit(self):
        document = {"elements":[
            {"type":"node","id":1,"lat":1,"lon":1,"tags":{"amenity":"hospital","name":"A"}},
            {"type":"node","id":2,"lat":2,"lon":2,"tags":{"amenity":"hospital","name":"B"}},
        ]}
        with self.assertRaisesRegex(ValueError, "POI count exceeds"):
            MODULE.convert(document, max_records=1)

    def test_invalid_nan_coordinates_are_skipped(self):
        document = {"elements":[
            {"type":"node","id":1,"lat":float("nan"),"lon":1,"tags":{"amenity":"hospital","name":"Bad"}},
            {"type":"node","id":2,"lat":1,"lon":1,"tags":{"amenity":"hospital","name":"Good"}},
        ]}
        self.assertEqual([x["id"] for x in MODULE.convert(document)], ["osm-node-2"])

    def test_atomic_file_import_preserves_previous_output_on_rejection(self):
        import json, tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "input.json"
            output = Path(directory) / "output.json"
            source.write_text(json.dumps({"elements":[
                {"type":"node","id":1,"lat":1,"lon":1,"tags":{"amenity":"hospital","name":"A"}},
                {"type":"node","id":2,"lat":2,"lon":2,"tags":{"amenity":"hospital","name":"B"}},
            ]}), encoding="utf-8")
            output.write_text("previous", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "POI count exceeds"):
                MODULE.convert_file(source, output, max_records=1)
            self.assertEqual(output.read_text(encoding="utf-8"), "previous")


    def test_rejects_extract_with_no_publishable_named_pois(self):
        with self.assertRaisesRegex(ValueError,"No valid named POIs"):
            MODULE.convert({"elements":[
                {"type":"node","id":1,"lat":19.4,"lon":-99.1,"tags":{"amenity":"hospital"}}
            ]})


    def test_applies_country_code_to_country_bounded_extract(self):
        document={"elements":[
            {"type":"node","id":77,"lat":19.4,"lon":-99.1,
             "tags":{"amenity":"hospital","name":"Hospital without country tag"}}
        ]}
        places=MODULE.convert(document,country_code="MX")
        self.assertEqual(places[0]["country_code"],"MX")

    def test_rejects_country_override_conflicting_with_source_tag(self):
        document={"elements":[
            {"type":"node","id":78,"lat":19.4,"lon":-99.1,
             "tags":{"amenity":"hospital","name":"Tagged place","addr:country":"US"}}
        ]}
        with self.assertRaisesRegex(ValueError,"conflicts with requested MX"):
            MODULE.convert(document,country_code="MX")

    def test_rejects_invalid_country_code_override(self):
        with self.assertRaisesRegex(ValueError,"ISO alpha-2 uppercase"):
            MODULE.convert({"elements":[]},country_code="mex")


if __name__ == "__main__":
    unittest.main()
