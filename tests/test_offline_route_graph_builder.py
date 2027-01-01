import argparse
import hashlib
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0, str(ROOT / "scripts"))
import build_offline_route_graph as MODULE


def node(node_id, lat, lon):
    return {"type":"node","id":node_id,"lat":lat,"lon":lon}


def way(way_id, refs, **tags):
    return {"type":"way","id":way_id,"nodes":refs,"tags":{"highway":"residential",**tags}}


class OfflineRouteGraphBuilderTests(unittest.TestCase):
    def sample(self):
        return {"elements":[
            node(1,19.4000,-99.1000),node(2,19.4010,-99.1000),node(3,19.4020,-99.1000),
            node(4,19.4010,-99.1010),
            way(10,[1,2,3]),
            way(11,[2,4],oneway="yes"),
        ]}

    def test_builds_valid_graph_with_walk_reverse_and_oneway_drive(self):
        graph,profiles=MODULE.normalize(self.sample(),[-99.11,19.39,-99.09,19.41])
        self.assertEqual(profiles,["bike","drive","walk"])
        edges={(e["from"],e["to"]):set(e["allowed_profiles"]) for e in graph["edges"]}
        self.assertIn(("1","2"),edges)
        self.assertIn(("2","1"),edges)
        self.assertIn("drive",edges[("1","2")])
        self.assertIn("drive",edges[("2","1")])
        self.assertIn(("2","4"),edges)
        self.assertIn("drive",edges[("2","4")])
        self.assertNotIn(("4","2"),edges)
        self.assertIn("walk",edges[("4","2")]) if ("4","2") in edges else self.fail("foot/walk reverse direction missing")

    def test_respects_motorway_and_private_access_restrictions(self):
        document={"elements":[node(1,19.4,-99.1),node(2,19.401,-99.1),node(3,19.402,-99.1),
                              way(20,[1,2],highway="motorway"),
                              way(21,[2,3],highway="residential",access="private")]}
        graph,profiles=MODULE.normalize(document,[-100,19,-98,20])
        self.assertEqual(profiles,["drive"])
        self.assertEqual(len(graph["edges"]),2)
        self.assertTrue(all(edge["highway"]=="motorway" for edge in graph["edges"]))

    def test_respects_bicycle_and_foot_access_tags(self):
        document={"elements":[node(1,19.4,-99.1),node(2,19.401,-99.1),
                              way(30,[1,2],bicycle="no",foot="no")]}
        graph,profiles=MODULE.normalize(document,[-100,19,-98,20])
        self.assertEqual(profiles,["drive"])
        self.assertEqual(len(graph["edges"]),2)
        self.assertTrue(all(edge["allowed_profiles"]==["drive"] for edge in graph["edges"]))

    def test_rejects_bad_bounds_and_oversized_element_sets(self):
        with self.assertRaisesRegex(ValueError,"--bounds"):
            MODULE.parse_bounds("1,2,3")
        with self.assertRaisesRegex(ValueError,"element count exceeds"):
            MODULE.normalize(self.sample(),[-100,19,-98,20],max_elements=1)

    def test_manifest_hash_counts_and_pending_review_gate(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            source=root/"source.json"; graph_path=root/"graph.json"; manifest_path=root/"manifest.json"
            source.write_text(json.dumps(self.sample()),encoding="utf-8")
            args=argparse.Namespace(input=source,graph_output=graph_path,manifest_output=manifest_path,
                pack_id="mx-city-routes",version="1.0.0",country_code="MX",bounds="-99.11,19.39,-99.09,19.41",
                graph_url="https://flysmartglobal.pages.dev/travel-safe/routing/mx-city-routes.json",
                source_registry_version="1",license_registry_version="1",max_elements=100,
                max_nodes=100,max_ways=100,signing_key=None,key_id=None)
            manifest=MODULE.build(args)
            data=graph_path.read_bytes()
            self.assertEqual(manifest["graph_sha256"],hashlib.sha256(data).hexdigest())
            self.assertEqual(manifest["graph_bytes"],len(data))
            self.assertEqual(manifest["nodes_count"],len(json.loads(data)["nodes"]))
            self.assertEqual(manifest["edges_count"],len(json.loads(data)["edges"]))
            self.assertEqual(manifest["publication_status"],"pending_review")
            self.assertNotIn("signature",manifest)
            self.assertEqual(json.loads(manifest_path.read_text())["id"],"mx-city-routes")

    @unittest.skipUnless(shutil.which("openssl"),"OpenSSL unavailable")
    def test_ed25519_signature_covers_final_manifest_state(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory); private=root/"private.pem"; public=root/"public.pem"
            subprocess.run(["openssl","genpkey","-algorithm","ED25519","-out",str(private)],check=True,capture_output=True)
            subprocess.run(["openssl","pkey","-in",str(private),"-pubout","-out",str(public)],check=True,capture_output=True)
            manifest={"schema_version":1,"id":"mx-city-routes","version":"1.0.0","publication_status":"signed_candidate_pending_release_review"}
            MODULE.sign_manifest(manifest,private,"ci-route-key")
            signature=manifest.pop("signature")
            payload=root/"payload.json"; sig=root/"signature.bin"
            payload.write_text(json.dumps(manifest,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
            import base64
            sig.write_bytes(base64.b64decode(signature["value"]))
            result=subprocess.run(["openssl","pkeyutl","-verify","-rawin","-pubin","-inkey",str(public),
                                   "-in",str(payload),"-sigfile",str(sig)],capture_output=True,text=True)
            self.assertEqual(result.returncode,0,result.stderr)


    def test_signing_is_blocked_until_source_and_odbl_registry_are_human_approved(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            source_registry=root/"sources.json"; license_registry=root/"licenses.json"
            source_registry.write_text(json.dumps({"sources":[{"id":"openstreetmap","review_status":"pending_review"}]}),encoding="utf-8")
            license_registry.write_text(json.dumps({"licenses":[{"id":"odbl-1.0","review_status":"pending_review"}]}),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"not human-reviewed and approved"):
                MODULE.require_approved_osm_rights(source_registry,license_registry)

    def test_signed_manifest_includes_source_and_license_review_provenance(self):
        source={"id":"openstreetmap","review_status":"approved","reviewed_by":"reviewer",
                "reviewed_at":"2027-01-01T00:00:00Z","evidence_urls":["https://www.openstreetmap.org/copyright"]}
        license_record={"id":"odbl-1.0","review_status":"approved","reviewed_by":"reviewer",
                "reviewed_at":"2027-01-01T00:00:00Z","evidence_urls":["https://opendatacommons.org/licenses/odbl/1-0/"],
                "commercial_use":True,"storage":True,"modification":True,"redistribution":True,
                "share_alike":True,"share_alike_compliance":"Provide the adapted database under ODbL 1.0 and required notices."}
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory); sources=root/"sources.json"; licenses=root/"licenses.json"
            sources.write_text(json.dumps({"sources":[source]}),encoding="utf-8")
            licenses.write_text(json.dumps({"licenses":[license_record]}),encoding="utf-8")
            approved_source,approved_license=MODULE.require_approved_osm_rights(sources,licenses)
            self.assertEqual(approved_source["reviewed_by"],"reviewer")
            self.assertIn("share_alike_compliance",approved_license)


    def test_oneway_bicycle_override_does_not_bypass_bicycle_no(self):
        document={"elements":[node(1,19.4,-99.1),node(2,19.401,-99.1),
                              way(40,[1,2],oneway="yes",bicycle="no")]}
        graph,profiles=MODULE.normalize(document,[-100,19,-98,20])
        edges={(e["from"],e["to"]):set(e["allowed_profiles"]) for e in graph["edges"]}
        self.assertEqual(profiles,["drive","walk"])
        self.assertNotIn("bike",edges[("1","2")])
        self.assertNotIn("bike",edges[("2","1")])


if __name__=="__main__":
    unittest.main()
