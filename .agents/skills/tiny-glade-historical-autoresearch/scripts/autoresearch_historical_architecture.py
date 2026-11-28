"""
Autonomous Multi-Source Historical & Archaeological Architecture Research CLI
for Tiny Glade Diorama Environments.

Queries live public encyclopedic, taxonomic, museum, and visual comparanda APIs:
  1. Wikipedia / MediaWiki Action API (en.wikipedia.org/w/api.php)
  2. Wikidata Entity & Taxonomy API (www.wikidata.org/w/api.php)
  3. Metropolitan Museum of Art Open Access API (collectionapi.metmuseum.org)
  4. Wikimedia Commons ImageInfo API (commons.wikimedia.org/w/api.php)

Enforces cross-process file-lock rate limiting (fcntl.flock + time.monotonic(), >= 1.05s)
and uses explicit status, header, key, magic-byte, and isinstance() checks only.

Usage:
  uv run --with requests --with pillow \
    .agents/skills/tiny-glade-historical-autoresearch/scripts/autoresearch_historical_architecture.py \
    research \
    --topic "Villa rustica" \
    --comparanda-queries "Villa Regina Boscoreale,Pompeii sacro-idyllic fresco,Roman dolia" \
    --met-query "Roman villa fresco" \
    --limit 6 \
    --output-dir ./scratch/villa_rustica_research
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import fcntl
import html
import io
import json
import os
import re
import sys
import time
from typing import Any
from PIL import Image, ImageDraw, ImageOps
import requests

Image.MAX_IMAGE_PIXELS = 80_000_000

HEADERS = {
    "User-Agent": (
        "TinyGladeHistoricalAutoresearch/1.0 "
        "(https://localhost/tiny-glade-studio; architectural-research@localhost) "
        "python-requests/2.32"
    ),
    "Accept": "application/json, image/*;q=0.9, */*;q=0.5",
}
LOCK_PATH = "/tmp/tiny_glade_historical_autoresearch_ratelimit.lock"
MIN_INTERVAL_SEC = 1.05

WIKIPEDIA_API = "https://en.wikipedia.org/w/api.php"
WIKIDATA_API = "https://www.wikidata.org/w/api.php"
COMMONS_API = "https://commons.wikimedia.org/w/api.php"
MET_SEARCH_API = "https://collectionapi.metmuseum.org/public/collection/v1.1/search"
MET_OBJECT_API = "https://collectionapi.metmuseum.org/public/collection/v1/objects"

WIKIDATA_ARCH_PROPS: list[tuple[str, str]] = [
    ("P31", "instance_of"),
    ("P279", "subclass_of"),
    ("P361", "part_of"),
    ("P527", "has_part"),
    ("P149", "architectural_style"),
    ("P186", "made_from_material"),
    ("P2348", "time_period"),
    ("P2596", "culture"),
    ("P17", "state_or_region"),
    ("P366", "function_or_use"),
    ("P373", "commons_category"),
]

ARCHITECTURAL_SECTION_KEYWORDS: tuple[str, ...] = (
    "architect",
    "layout",
    "plan",
    "design",
    "structur",
    "construct",
    "material",
    "masonry",
    "roof",
    "courtyard",
    "pars ",
    "water",
    "garden",
    "feature",
    "room",
    "interior",
    "exterior",
    "excavat",
    "archaeolog",
    "typolog",
    "history",
    "origin",
    "function",
    "regional",
)

ARCHITECTURAL_VOCABULARY: dict[str, tuple[str, ...]] = {
    "masonry_and_walling": (
        "limestone",
        "travertine",
        "tufa",
        "ashlar",
        "brick",
        "opus",
        "mortar",
        "plaster",
        "stucco",
        "limewash",
        "intonaco",
        "wattle",
        "daub",
        "timber",
        "oak",
        "cedar",
        "cypress",
        "fieldstone",
        "cobble",
        "rubble",
        "quoin",
        "buttress",
        "shikkui",
        "yakisugi",
    ),
    "roofing_and_superstructure": (
        "tegula",
        "tegulae",
        "imbrex",
        "imbrices",
        "terracotta",
        "tile",
        "slate",
        "thatch",
        "shingle",
        "gable",
        "hipped",
        "irimoya",
        "kawara",
        "eaves",
        "rafter",
        "dormer",
        "turret",
        "tower",
        "chimney",
        "finial",
    ),
    "courtyard_water_and_working_props": (
        "courtyard",
        "peristyle",
        "porticus",
        "portico",
        "colonnade",
        "arch",
        "vault",
        "cistern",
        "well",
        "puteal",
        "trough",
        "fountain",
        "aqueduct",
        "millrace",
        "waterwheel",
        "dolia",
        "dolium",
        "amphora",
        "press",
        "torcularium",
        "granary",
        "barn",
        "pergola",
        "cloister",
        "veranda",
        "engawa",
    ),
}


def rate_limited_get(
    url: str,
    params: dict[str, str] | list[tuple[str, str]] | None = None,
) -> requests.Response:
    """Executes an HTTP GET serialized via an exclusive cross-process file lock (>= 1.05s)."""
    lock_dir = os.path.dirname(LOCK_PATH)
    if lock_dir:
        os.makedirs(lock_dir, exist_ok=True)
    with open(LOCK_PATH, "a+", encoding="utf-8") as lock_file:
        fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX)
        lock_file.seek(0)
        raw_ts = lock_file.read().strip()
        if raw_ts and raw_ts.replace(".", "", 1).isdigit():
            last_ts = float(raw_ts)
            elapsed = time.monotonic() - last_ts
            if 0.0 <= elapsed < MIN_INTERVAL_SEC:
                time.sleep(MIN_INTERVAL_SEC - elapsed)
        resp = requests.get(url, params=params, headers=HEADERS, timeout=30)
        lock_file.seek(0)
        lock_file.truncate()
        lock_file.write(f"{time.monotonic():.6f}")
        lock_file.flush()
        fcntl.flock(lock_file.fileno(), fcntl.LOCK_UN)
    return resp


def decode_json_dict(resp: requests.Response) -> dict[str, Any]:
    """Safely validates HTTP 200 and JSON structure before decoding into a dict."""
    if resp.status_code != 200:
        return {}
    ctype = resp.headers.get("Content-Type", "").lower()
    body = resp.text.strip()
    if not body or not body.startswith("{"):
        return {}
    if "json" not in ctype and not body.endswith("}"):
        return {}
    parsed = resp.json()
    return parsed if isinstance(parsed, dict) else {}


def strip_html_tags(raw: str) -> str:
    """Removes HTML markup and normalizes whitespace from Wikimedia metadata strings."""
    if not raw:
        return ""
    unescaped = html.unescape(raw)
    no_tags = re.sub(r"<[^>]+>", " ", unescaped)
    return re.sub(r"\s+", " ", no_tags).strip()


def ascii_label(text: str, max_len: int = 56) -> str:
    """Converts an arbitrary UTF-8 title into clean printable ASCII for Pillow board labels."""
    cleaned = "".join(ch if 32 <= ord(ch) <= 126 else " " for ch in text)
    compact = re.sub(r"\s+", " ", cleaned).strip()
    return compact[:max_len]


def is_valid_bitmap_bytes(raw: bytes) -> bool:
    """Verifies non-truncated JPEG or PNG signatures before passing bytes to Pillow."""
    if len(raw) < 2048:
        return False
    is_jpeg = raw[:3] == b"\xff\xd8\xff" and b"\xff\xd9" in raw[-4096:]
    is_png = raw[:8] == b"\x89PNG\r\n\x1a\n" and b"IEND" in raw[-256:]
    return is_jpeg or is_png


def parse_wiki_sections(extract_text: str) -> tuple[str, list[dict[str, str]]]:
    """Splits a MediaWiki plaintext extract (`== Heading ==`) into lead summary and sections."""
    if not extract_text.strip():
        return "", []
    pattern = re.compile(r"^(={2,4})\s*(.+?)\s*\1\s*$", re.MULTILINE)
    matches = list(pattern.finditer(extract_text))
    if not matches:
        return extract_text.strip(), []

    lead = extract_text[: matches[0].start()].strip()
    sections: list[dict[str, str]] = []
    for idx, match in enumerate(matches):
        heading = match.group(2).strip()
        start_pos = match.end()
        end_pos = matches[idx + 1].start() if idx + 1 < len(matches) else len(extract_text)
        body = extract_text[start_pos:end_pos].strip()
        if not body:
            continue
        heading_low = heading.lower()
        if heading_low in ("see also", "references", "external links", "further reading", "notes"):
            continue
        is_arch = any(kw in heading_low for kw in ARCHITECTURAL_SECTION_KEYWORDS)
        sections.append(
            {
                "heading": heading,
                "architectural_relevance": "high" if is_arch else "contextual",
                "content": body[:3500],
            }
        )
    return lead[:4000], sections


def fetch_wikipedia_synthesis(topic: str) -> dict[str, Any]:
    """Queries MediaWiki Action API for plaintext article synthesis, sections, and links."""
    resolved_title = topic.strip()
    search_params = {
        "action": "query",
        "list": "search",
        "srsearch": resolved_title,
        "srlimit": "5",
        "format": "json",
    }
    search_data = decode_json_dict(rate_limited_get(WIKIPEDIA_API, params=search_params))
    search_hits = search_data.get("query", {}).get("search", [])
    search_titles = [
        h.get("title", "") for h in search_hits if isinstance(h, dict) and h.get("title")
    ]

    page_params = {
        "action": "query",
        "titles": resolved_title,
        "redirects": "1",
        "prop": "extracts|links|categories|pageprops|info",
        "inprop": "url",
        "explaintext": "1",
        "exsectionformat": "wiki",
        "plnamespace": "0",
        "pllimit": "50",
        "clshow": "!hidden",
        "cllimit": "35",
        "format": "json",
    }
    page_data = decode_json_dict(rate_limited_get(WIKIPEDIA_API, params=page_params))
    pages = page_data.get("query", {}).get("pages", {})
    chosen_page: dict[str, Any] = {}
    if isinstance(pages, dict):
        for _, p_obj in pages.items():
            if isinstance(p_obj, dict) and "missing" not in p_obj:
                chosen_page = p_obj
                break

    if not chosen_page and search_titles:
        page_params["titles"] = search_titles[0]
        fallback_data = decode_json_dict(rate_limited_get(WIKIPEDIA_API, params=page_params))
        fb_pages = fallback_data.get("query", {}).get("pages", {})
        if isinstance(fb_pages, dict):
            for _, p_obj in fb_pages.items():
                if isinstance(p_obj, dict) and "missing" not in p_obj:
                    chosen_page = p_obj
                    break

    if not chosen_page:
        return {
            "query_topic": topic,
            "found": False,
            "search_suggestions": search_titles,
        }

    extract_raw = chosen_page.get("extract", "")
    lead_summary, sections = parse_wiki_sections(extract_raw if isinstance(extract_raw, str) else "")
    links = [
        lnk.get("title", "")
        for lnk in chosen_page.get("links", [])
        if isinstance(lnk, dict) and lnk.get("title")
    ]
    categories = [
        cat.get("title", "").replace("Category:", "")
        for cat in chosen_page.get("categories", [])
        if isinstance(cat, dict) and cat.get("title")
    ]
    pageprops = chosen_page.get("pageprops", {})
    wikibase_item = pageprops.get("wikibase_item", "") if isinstance(pageprops, dict) else ""

    return {
        "query_topic": topic,
        "found": True,
        "resolved_title": chosen_page.get("title", resolved_title),
        "pageid": chosen_page.get("pageid"),
        "canonical_url": chosen_page.get("fullurl", ""),
        "wikibase_item": wikibase_item,
        "summary": lead_summary,
        "sections": sections,
        "categories": categories,
        "related_articles": links[:40],
        "search_alternatives": search_titles,
    }


def extract_wikidata_claim_targets(claims: dict[str, Any], prop_id: str) -> tuple[list[str], list[str]]:
    """Extracts entity QIDs and literal string values from a Wikidata property claim list."""
    qids: list[str] = []
    literals: list[str] = []
    prop_list = claims.get(prop_id, [])
    if not isinstance(prop_list, list):
        return qids, literals
    for stmt in prop_list[:12]:
        if not isinstance(stmt, dict):
            continue
        mainsnak = stmt.get("mainsnak", {})
        if not isinstance(mainsnak, dict):
            continue
        datavalue = mainsnak.get("datavalue", {})
        if not isinstance(datavalue, dict):
            continue
        val = datavalue.get("value")
        if isinstance(val, dict) and isinstance(val.get("id"), str):
            qid = val["id"]
            if qid not in qids:
                qids.append(qid)
        elif isinstance(val, str) and val not in literals:
            literals.append(val)
    return qids, literals


def fetch_wikidata_taxonomy(topic: str, preferred_qid: str = "") -> dict[str, Any]:
    """Queries Wikidata wbsearchentities + wbgetentities and resolves architectural property labels."""
    search_params = {
        "action": "wbsearchentities",
        "search": topic.strip(),
        "language": "en",
        "limit": "5",
        "format": "json",
    }
    search_data = decode_json_dict(rate_limited_get(WIKIDATA_API, params=search_params))
    raw_hits = search_data.get("search", [])
    matches: list[dict[str, Any]] = []
    if isinstance(raw_hits, list):
        for hit in raw_hits:
            if not isinstance(hit, dict) or not hit.get("id"):
                continue
            matches.append(
                {
                    "id": hit.get("id", ""),
                    "label": hit.get("label", ""),
                    "description": hit.get("description", ""),
                    "concepturi": hit.get("concepturi", ""),
                    "aliases": hit.get("aliases", []) if isinstance(hit.get("aliases"), list) else [],
                }
            )

    primary_qid = preferred_qid.strip()
    if not primary_qid and matches:
        primary_qid = matches[0]["id"]
    if not primary_qid:
        return {"query_topic": topic, "primary_entity": None, "search_matches": matches}

    ent_params = {
        "action": "wbgetentities",
        "ids": primary_qid,
        "props": "labels|descriptions|aliases|claims",
        "languages": "en",
        "format": "json",
    }
    ent_data = decode_json_dict(rate_limited_get(WIKIDATA_API, params=ent_params))
    ent_obj = ent_data.get("entities", {}).get(primary_qid, {})
    if not isinstance(ent_obj, dict) or not ent_obj:
        return {"query_topic": topic, "primary_entity": None, "search_matches": matches}

    claims = ent_obj.get("claims", {})
    claims_dict = claims if isinstance(claims, dict) else {}
    raw_prop_map: dict[str, tuple[list[str], list[str]]] = {}
    referenced_qids: list[str] = []
    for prop_id, prop_name in WIKIDATA_ARCH_PROPS:
        qids, lits = extract_wikidata_claim_targets(claims_dict, prop_id)
        raw_prop_map[prop_name] = (qids, lits)
        for qid in qids:
            if qid not in referenced_qids and len(referenced_qids) < 45:
                referenced_qids.append(qid)

    qid_labels: dict[str, str] = {}
    if referenced_qids:
        lbl_params = {
            "action": "wbgetentities",
            "ids": "|".join(referenced_qids),
            "props": "labels|descriptions",
            "languages": "en",
            "format": "json",
        }
        lbl_data = decode_json_dict(rate_limited_get(WIKIDATA_API, params=lbl_params))
        lbl_entities = lbl_data.get("entities", {})
        if isinstance(lbl_entities, dict):
            for qid, q_obj in lbl_entities.items():
                if not isinstance(q_obj, dict):
                    continue
                en_lbl = q_obj.get("labels", {}).get("en", {}).get("value", "")
                en_dsc = q_obj.get("descriptions", {}).get("en", {}).get("value", "")
                if en_lbl and en_dsc:
                    qid_labels[qid] = f"{en_lbl} ({qid}: {en_dsc})"
                elif en_lbl:
                    qid_labels[qid] = f"{en_lbl} ({qid})"
                else:
                    qid_labels[qid] = qid

    resolved_props: dict[str, list[str]] = {}
    for _, prop_name in WIKIDATA_ARCH_PROPS:
        qids, lits = raw_prop_map[prop_name]
        vals = [qid_labels.get(q, q) for q in qids] + lits
        if vals:
            resolved_props[prop_name] = vals

    en_label = ent_obj.get("labels", {}).get("en", {}).get("value", "")
    en_desc = ent_obj.get("descriptions", {}).get("en", {}).get("value", "")
    alias_objs = ent_obj.get("aliases", {}).get("en", [])
    en_aliases = [
        a.get("value", "") for a in alias_objs if isinstance(a, dict) and a.get("value")
    ]

    return {
        "query_topic": topic,
        "primary_entity": {
            "id": primary_qid,
            "label": en_label,
            "description": en_desc,
            "aliases": en_aliases,
            "concepturi": f"http://www.wikidata.org/entity/{primary_qid}",
            "architectural_taxonomy": resolved_props,
        },
        "search_matches": matches,
    }


def fetch_met_museum_comparanda(
    met_query: str,
    fallback_topic: str,
    max_items: int,
    max_detail_probes: int,
    img_dir: str,
    start_board_index: int = 1,
) -> tuple[dict[str, Any], list[tuple[str, str, str]]]:
    """
    Queries The Metropolitan Museum of Art Open Access API for public-domain artifacts,
    models, frescoes, and reliefs, downloading verified images into `img_dir`.
    """
    os.makedirs(img_dir, exist_ok=True)
    candidate_queries = [met_query.strip()]
    words = [w for w in re.split(r"\s+", met_query.strip()) if len(w) > 2]
    if len(words) >= 2:
        short_q = " ".join(words[:2])
        if short_q not in candidate_queries:
            candidate_queries.append(short_q)
    if fallback_topic.strip() and fallback_topic.strip() not in candidate_queries:
        candidate_queries.append(fallback_topic.strip())

    obj_ids: list[int] = []
    query_used = met_query.strip()
    total_hits = 0

    for cand_q in candidate_queries:
        # Met Collection API v1.1 (Elastic-backed) uses offset + limit pagination
        params = [
            ("hasImages", "true"),
            ("isPublicDomain", "true"),
            ("limit", str(max(20, max_detail_probes * 2))),
            ("offset", "0"),
            ("q", cand_q),
        ]
        s_data = decode_json_dict(rate_limited_get(MET_SEARCH_API, params=params))
        raw_ids = s_data.get("objectIDs")
        if isinstance(raw_ids, list) and len(raw_ids) > 0:
            obj_ids = [oid for oid in raw_ids if isinstance(oid, int)]
            query_used = cand_q
            total_val = s_data.get("total", len(obj_ids))
            total_hits = total_val if isinstance(total_val, int) else len(obj_ids)
            break

    saved_objects: list[dict[str, Any]] = []
    board_entries: list[tuple[str, str, str]] = []
    probed = 0

    for oid in obj_ids:
        if len(saved_objects) >= max_items or probed >= max_detail_probes:
            break
        probed += 1
        detail = decode_json_dict(rate_limited_get(f"{MET_OBJECT_API}/{oid}"))
        if not detail or not detail.get("isPublicDomain"):
            continue
        img_url = detail.get("primaryImageSmall") or detail.get("primaryImage") or ""
        if not isinstance(img_url, str) or not img_url.startswith("http"):
            continue

        img_resp = rate_limited_get(img_url)
        if img_resp.status_code != 200 or not is_valid_bitmap_bytes(img_resp.content):
            continue

        board_idx = start_board_index + len(saved_objects)
        local_fp = os.path.join(img_dir, f"met_{board_idx:02d}_{oid}.jpg")
        im = Image.open(io.BytesIO(img_resp.content)).convert("RGB")
        im.save(local_fp, quality=90)

        title = str(detail.get("title") or detail.get("objectName") or f"Met Object {oid}")
        obj_date = str(detail.get("objectDate") or "")
        culture = str(detail.get("culture") or detail.get("period") or "")
        medium = str(detail.get("medium") or "")
        raw_tags = detail.get("tags")
        tags = [
            str(t.get("term", ""))
            for t in (raw_tags if isinstance(raw_tags, list) else [])
            if isinstance(t, dict) and t.get("term")
        ]

        saved_objects.append(
            {
                "board_index": board_idx,
                "objectID": oid,
                "title": title,
                "objectName": str(detail.get("objectName") or ""),
                "culture": str(detail.get("culture") or ""),
                "period": str(detail.get("period") or ""),
                "objectDate": obj_date,
                "objectBeginDate": detail.get("objectBeginDate"),
                "objectEndDate": detail.get("objectEndDate"),
                "medium": medium,
                "dimensions": str(detail.get("dimensions") or ""),
                "department": str(detail.get("department") or ""),
                "classification": str(detail.get("classification") or ""),
                "objectURL": str(detail.get("objectURL") or ""),
                "image_url": img_url,
                "local_image_path": local_fp,
                "tags": tags,
            }
        )
        sub_meta = " | ".join(part for part in (culture, obj_date, medium[:32]) if part)
        board_entries.append((f"[MET #{board_idx:02d}] {title}", sub_meta, local_fp))

    summary = {
        "requested_query": met_query,
        "query_used": query_used,
        "total_public_domain_hits": total_hits,
        "retrieved_count": len(saved_objects),
        "objects": saved_objects,
    }
    return summary, board_entries


def fetch_commons_comparanda(
    queries: list[str],
    max_items: int,
    img_dir: str,
    start_board_index: int = 1,
) -> tuple[dict[str, Any], list[tuple[str, str, str]]]:
    """
    Queries Wikimedia Commons ImageInfo API across multiple architectural/archaeological queries,
    round-robin sampling results so every query contributes real visual comparanda.
    """
    os.makedirs(img_dir, exist_ok=True)
    clean_queries = [q.strip() for q in queries if q.strip()]
    per_query_fetch = max(5, (max_items // max(1, len(clean_queries))) + 4)

    buckets: list[list[dict[str, Any]]] = []
    seen_titles: set[str] = set()

    for q in clean_queries:
        q_variants = [q]
        tokens = [tok for tok in re.split(r"[\s\-]+", q) if len(tok) > 2]
        if len(tokens) >= 3:
            broad_q = f"{tokens[0]} {tokens[-1]}"
            if broad_q not in q_variants:
                q_variants.append(broad_q)

        q_candidates: list[dict[str, Any]] = []
        for q_try in q_variants:
            params = {
                "action": "query",
                "generator": "search",
                "gsrsearch": f"filetype:bitmap {q_try}",
                "gsrnamespace": "6",
                "gsrlimit": str(per_query_fetch),
                "prop": "imageinfo",
                "iiprop": "url|mime|size|extmetadata",
                "iiurlwidth": "960",
                "format": "json",
            }
            c_data = decode_json_dict(rate_limited_get(COMMONS_API, params=params))
            pages = c_data.get("query", {}).get("pages", {})
            if isinstance(pages, dict):
                for _, page in pages.items():
                    if not isinstance(page, dict):
                        continue
                    title = str(page.get("title") or "")
                    if not title or title in seen_titles:
                        continue
                    iinfo_list = page.get("imageinfo", [])
                    if not isinstance(iinfo_list, list) or not iinfo_list:
                        continue
                    iinfo = iinfo_list[0]
                    if not isinstance(iinfo, dict):
                        continue
                    mime = str(iinfo.get("mime") or "")
                    thumb_url = str(iinfo.get("thumburl") or iinfo.get("url") or "")
                    if mime not in ("image/jpeg", "image/png") or not thumb_url.startswith("http"):
                        continue
                    seen_titles.add(title)
                    ext = iinfo.get("extmetadata", {})
                    ext_dict = ext if isinstance(ext, dict) else {}
                    desc_raw = str(ext_dict.get("ImageDescription", {}).get("value", ""))
                    lic_raw = str(ext_dict.get("LicenseShortName", {}).get("value", ""))
                    date_raw = str(ext_dict.get("DateTimeOriginal", {}).get("value", ""))
                    q_candidates.append(
                        {
                            "query": q_try,
                            "requested_query": q,
                            "file_title": title.replace("File:", ""),
                            "thumb_url": thumb_url,
                            "full_url": str(iinfo.get("url") or thumb_url),
                            "description_url": str(iinfo.get("descriptionurl") or ""),
                            "mime": mime,
                            "width": iinfo.get("width"),
                            "height": iinfo.get("height"),
                            "description": strip_html_tags(desc_raw)[:400],
                            "date": strip_html_tags(date_raw)[:80],
                            "license": strip_html_tags(lic_raw)[:60],
                        }
                    )
            if q_candidates:
                break
        buckets.append(q_candidates)

    interleaved: list[dict[str, Any]] = []
    max_bucket_len = max((len(b) for b in buckets), default=0)
    for depth_idx in range(max_bucket_len):
        for bucket in buckets:
            if depth_idx < len(bucket):
                interleaved.append(bucket[depth_idx])

    saved_commons: list[dict[str, Any]] = []
    board_entries: list[tuple[str, str, str]] = []

    for cand in interleaved:
        if len(saved_commons) >= max_items:
            break
        img_resp = rate_limited_get(cand["thumb_url"])
        if img_resp.status_code != 200 or not is_valid_bitmap_bytes(img_resp.content):
            continue

        board_idx = start_board_index + len(saved_commons)
        local_fp = os.path.join(img_dir, f"commons_{board_idx:02d}.jpg")
        im = Image.open(io.BytesIO(img_resp.content)).convert("RGB")
        im.save(local_fp, quality=90)

        record = dict(cand)
        record["board_index"] = board_idx
        record["local_image_path"] = local_fp
        saved_commons.append(record)

        short_title = re.sub(r"\.[a-zA-Z0-9]{3,4}$", "", cand["file_title"])
        sub_meta = f"Query: {cand['query']} | {cand['license'] or 'Wikimedia Commons'}"
        board_entries.append((f"[COMMONS #{board_idx:02d}] {short_title}", sub_meta, local_fp))

    summary = {
        "queries": clean_queries,
        "retrieved_count": len(saved_commons),
        "images": saved_commons,
    }
    return summary, board_entries


def analyze_corpus_architectural_terms(
    wiki_data: dict[str, Any],
    wikidata_data: dict[str, Any],
    met_data: dict[str, Any],
    commons_data: dict[str, Any],
) -> dict[str, dict[str, int]]:
    """Counts real architectural material, structural, and prop terms attested in live responses."""
    chunks: list[str] = []
    if isinstance(wiki_data.get("summary"), str):
        chunks.append(wiki_data["summary"])
    for sec in wiki_data.get("sections", []):
        if isinstance(sec, dict):
            chunks.append(str(sec.get("heading", "")))
            chunks.append(str(sec.get("content", "")))

    primary_ent = wikidata_data.get("primary_entity")
    if isinstance(primary_ent, dict):
        chunks.append(str(primary_ent.get("description", "")))
        tax = primary_ent.get("architectural_taxonomy", {})
        if isinstance(tax, dict):
            for vals in tax.values():
                if isinstance(vals, list):
                    chunks.extend(str(v) for v in vals)

    for m_obj in met_data.get("objects", []):
        if isinstance(m_obj, dict):
            chunks.append(str(m_obj.get("title", "")))
            chunks.append(str(m_obj.get("medium", "")))
            chunks.append(str(m_obj.get("classification", "")))

    for c_obj in commons_data.get("images", []):
        if isinstance(c_obj, dict):
            chunks.append(str(c_obj.get("file_title", "")))
            chunks.append(str(c_obj.get("description", "")))

    full_text = " ".join(chunks).lower()
    observed: dict[str, dict[str, int]] = {}
    for group_name, terms in ARCHITECTURAL_VOCABULARY.items():
        group_counts: dict[str, int] = {}
        for term in terms:
            matches = re.findall(rf"\b{re.escape(term)}\b", full_text)
            if matches:
                group_counts[term] = len(matches)
        sorted_counts = dict(sorted(group_counts.items(), key=lambda kv: (-kv[1], kv[0])))
        observed[group_name] = sorted_counts
    return observed


def build_comparanda_board(
    items: list[tuple[str, str, str]],
    title: str,
    subtitle: str,
    provenance_line: str,
    out_path: str,
    cols: int = 3,
    cell_w: int = 560,
    cell_h: int = 390,
) -> None:
    """Assembles a high-resolution dark-mode architectural & museum comparanda study board."""
    header_h = 98
    rows = max(1, (len(items) + cols - 1) // cols)
    pad_x = 18
    pad_y = 18
    board_w = cols * cell_w + pad_x * 2
    board_h = header_h + rows * cell_h + pad_y

    sheet = Image.new("RGB", (board_w, board_h), (20, 18, 23))
    draw = ImageDraw.Draw(sheet)
    draw.rectangle([(0, 0), (board_w, header_h - 10)], fill=(32, 28, 37))
    draw.line([(0, header_h - 10), (board_w, header_h - 10)], fill=(94, 79, 68), width=2)

    draw.text((24, 16), ascii_label(title, 96), fill=(248, 237, 218))
    draw.text((24, 42), ascii_label(subtitle, 128), fill=(208, 188, 166))
    draw.text((24, 65), ascii_label(provenance_line, 140), fill=(156, 174, 152))

    img_box_w = cell_w - 20
    img_box_h = cell_h - 58

    for idx, (primary_lbl, secondary_lbl, fp) in enumerate(items):
        col_i = idx % cols
        row_i = idx // cols
        x0 = pad_x + col_i * cell_w + 10
        y0 = header_h + row_i * cell_h + 6

        draw.rectangle(
            [(x0 - 3, y0 - 3), (x0 + img_box_w + 3, y0 + cell_h - 14)],
            fill=(29, 26, 33),
            outline=(58, 51, 63),
            width=1,
        )
        fitted = ImageOps.fit(
            Image.open(fp).convert("RGB"),
            (img_box_w, img_box_h),
            Image.Resampling.LANCZOS,
        )
        sheet.paste(fitted, (x0, y0))
        is_met = primary_lbl.startswith("[MET")
        badge_col = (232, 198, 138) if is_met else (178, 214, 194)
        draw.text((x0 + 4, y0 + img_box_h + 7), ascii_label(primary_lbl, 68), fill=badge_col)
        draw.text(
            (x0 + 4, y0 + img_box_h + 26),
            ascii_label(secondary_lbl, 74),
            fill=(182, 173, 166),
        )

    sheet.save(out_path, quality=92)


def run_full_research(args: argparse.Namespace) -> None:
    """Executes the full 4-API historical autoresearch pipeline and writes dossier + board."""
    if args.limit < 1:
        sys.stderr.write("Error: --limit must be >= 1.\n")
        sys.exit(1)

    out_dir = os.path.abspath(args.output_dir)
    img_dir = os.path.join(out_dir, "images")
    os.makedirs(img_dir, exist_ok=True)

    comparanda_queries = [q.strip() for q in args.comparanda_queries.split(",") if q.strip()]
    if not comparanda_queries:
        comparanda_queries = [args.topic.strip()]

    print(f"[1/4] Querying Wikipedia / MediaWiki Action API for topic: '{args.topic}'...")
    wiki_data = fetch_wikipedia_synthesis(args.topic)
    preferred_qid = str(wiki_data.get("wikibase_item") or "")

    print(f"[2/4] Querying Wikidata Taxonomy API (preferred QID: '{preferred_qid or 'auto'}')...")
    wikidata_data = fetch_wikidata_taxonomy(args.topic, preferred_qid=preferred_qid)

    # Balance visual slots across Met Museum public-domain objects and Wikimedia Commons comparanda
    met_budget = max(1, args.limit // 2) if args.limit >= 2 else 1
    met_probe_cap = max(args.limit, met_budget + 4)

    print(
        f"[3/4] Querying Metropolitan Museum Open Access API for '{args.met_query}' "
        f"(target {met_budget}, cap {args.limit})..."
    )
    met_data, met_board = fetch_met_museum_comparanda(
        met_query=args.met_query,
        fallback_topic=args.topic,
        max_items=met_budget,
        max_detail_probes=met_probe_cap,
        img_dir=img_dir,
        start_board_index=1,
    )

    commons_budget = max(1, args.limit - len(met_board))
    print(
        f"[4/4] Querying Wikimedia Commons ImageInfo API across {len(comparanda_queries)} queries "
        f"(target {commons_budget})..."
    )
    commons_data, commons_board = fetch_commons_comparanda(
        queries=comparanda_queries,
        max_items=commons_budget,
        img_dir=img_dir,
        start_board_index=len(met_board) + 1,
    )

    combined_board = met_board + commons_board
    if not combined_board:
        sys.stderr.write(
            "Error: Zero public-domain visual comparanda retrieved from Met Museum or Commons.\n"
        )
        sys.exit(1)

    board_path = os.path.join(out_dir, "historical_comparanda_board.jpg")
    cols = 2 if len(combined_board) <= 4 else 3
    resolved_title = str(wiki_data.get("resolved_title") or args.topic)
    wd_id = ""
    if isinstance(wikidata_data.get("primary_entity"), dict):
        wd_id = str(wikidata_data["primary_entity"].get("id") or "")

    build_comparanda_board(
        items=combined_board,
        title=f"HISTORICAL & ARCHAEOLOGICAL COMPARANDA DOSSIER: {resolved_title.upper()}",
        subtitle=(
            f"Wikidata: {wd_id or 'N/A'} | Met Query: {args.met_query} | "
            f"Commons: {' ; '.join(comparanda_queries)}"
        ),
        provenance_line=(
            f"Live Public-Domain Sources: {len(met_board)} Met Museum Open Access + "
            f"{len(commons_board)} Wikimedia Commons | Wikipedia Sections: "
            f"{len(wiki_data.get('sections', []))}"
        ),
        out_path=board_path,
        cols=cols,
    )

    term_mentions = analyze_corpus_architectural_terms(
        wiki_data=wiki_data,
        wikidata_data=wikidata_data,
        met_data=met_data,
        commons_data=commons_data,
    )

    dossier = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "parameters": {
            "topic": args.topic,
            "comparanda_queries": comparanda_queries,
            "met_query": args.met_query,
            "limit": args.limit,
            "output_dir": out_dir,
        },
        "outputs": {
            "comparanda_board_jpg": board_path,
            "total_visual_plates": len(combined_board),
            "met_plates": len(met_board),
            "commons_plates": len(commons_board),
        },
        "wikipedia": wiki_data,
        "wikidata": wikidata_data,
        "met_museum_open_access": met_data,
        "wikimedia_commons": commons_data,
        "attested_architectural_terms": term_mentions,
    }

    dossier_path = os.path.join(out_dir, "historical_dossier.json")
    with open(dossier_path, "w", encoding="utf-8") as df:
        json.dump(dossier, df, indent=2, ensure_ascii=False)

    print(f"Saved dossier JSON: {dossier_path}")
    print(f"Saved comparanda board ({len(combined_board)} plates): {board_path}")


def run_wikipedia_only(args: argparse.Namespace) -> None:
    """Runs standalone Wikipedia + Wikidata architectural synthesis lookup."""
    wiki_data = fetch_wikipedia_synthesis(args.topic)
    wd_data = fetch_wikidata_taxonomy(
        args.topic,
        preferred_qid=str(wiki_data.get("wikibase_item") or ""),
    )
    payload = {"wikipedia": wiki_data, "wikidata": wd_data}
    if args.output_json:
        out_fp = os.path.abspath(args.output_json)
        os.makedirs(os.path.dirname(out_fp), exist_ok=True)
        with open(out_fp, "w", encoding="utf-8") as jf:
            json.dump(payload, jf, indent=2, ensure_ascii=False)
        print(f"Saved Wikipedia + Wikidata JSON to: {out_fp}")
    else:
        print(json.dumps(payload, indent=2, ensure_ascii=False))


def run_met_only(args: argparse.Namespace) -> None:
    """Runs standalone Metropolitan Museum Open Access public-domain search."""
    out_dir = os.path.abspath(args.output_dir)
    img_dir = os.path.join(out_dir, "images")
    met_data, met_board = fetch_met_museum_comparanda(
        met_query=args.met_query,
        fallback_topic=args.met_query,
        max_items=max(1, args.limit),
        max_detail_probes=max(args.limit + 5, args.limit * 2),
        img_dir=img_dir,
        start_board_index=1,
    )
    out_fp = os.path.join(out_dir, "met_comparanda.json")
    with open(out_fp, "w", encoding="utf-8") as mf:
        json.dump(met_data, mf, indent=2, ensure_ascii=False)
    print(f"Saved {len(met_board)} Met Museum public-domain objects to: {out_fp}")


def add_full_dossier_arguments(subparser: argparse.ArgumentParser) -> None:
    """Registers the required arguments shared by `research` and `dossier` subcommands."""
    subparser.add_argument(
        "--topic",
        required=True,
        help="Primary architectural/archaeological topic (e.g. 'Villa rustica')",
    )
    subparser.add_argument(
        "--comparanda-queries",
        required=True,
        help="Comma-separated Wikimedia Commons visual queries",
    )
    subparser.add_argument(
        "--met-query",
        required=True,
        help="Metropolitan Museum Open Access public-domain search query",
    )
    subparser.add_argument(
        "--limit",
        type=int,
        required=True,
        help="Maximum visual comparanda plates to assemble across Met Museum & Commons",
    )
    subparser.add_argument(
        "--output-dir",
        required=True,
        help="Output directory for historical_dossier.json and historical_comparanda_board.jpg",
    )


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Autonomous Historical & Archaeological Architecture Research CLI "
            "(Wikipedia + Wikidata + Met Museum Open Access + Wikimedia Commons)."
        )
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    p_research = subparsers.add_parser(
        "research",
        help="Run full multi-source research producing historical_dossier.json + historical_comparanda_board.jpg",
    )
    add_full_dossier_arguments(p_research)
    p_research.set_defaults(func=run_full_research)

    p_dossier = subparsers.add_parser(
        "dossier",
        help="Alias for 'research': build complete historical_dossier.json + historical_comparanda_board.jpg",
    )
    add_full_dossier_arguments(p_dossier)
    p_dossier.set_defaults(func=run_full_research)

    p_wiki = subparsers.add_parser(
        "wikipedia",
        help="Fetch Wikipedia architectural sections + Wikidata taxonomic claims for a topic",
    )
    p_wiki.add_argument("--topic", required=True, help="Wikipedia/Wikidata architectural topic")
    p_wiki.add_argument("--output-json", default="", help="Optional path to write JSON output")
    p_wiki.set_defaults(func=run_wikipedia_only)

    p_met = subparsers.add_parser(
        "met",
        help="Harvest public-domain architectural comparanda from The Met Open Access API",
    )
    p_met.add_argument("--met-query", required=True, help="Met Museum Open Access search query")
    p_met.add_argument("--limit", type=int, required=True, help="Max public-domain objects")
    p_met.add_argument("--output-dir", required=True, help="Directory for images & JSON")
    p_met.set_defaults(func=run_met_only)

    return parser


def main() -> None:
    parser = build_arg_parser()
    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
