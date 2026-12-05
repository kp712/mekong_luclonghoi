"""The 4‰ reach (km from the river mouth) that every KTTV 10-day bulletin prints per river, in the block
"Chiều sâu ranh mặn 4‰ tại các cửa sông chính". A bulletin prints it twice: for the 10 days just past (section 1, before
"Bảng 2") and as a forecast (after "Bảng 2"). It is a reported limit, never a station reading."""
import re

BLOCK = re.compile(r"Chiều sâu ranh mặn 4‰")
LINE = re.compile(r"Sông ([^:;]+?):\s*Phạm vi xâm nhập mặn\s*(\d+)\s*-\s*(\d+)\s*km")
FORECAST_TABLE = re.compile(r"Bảng\s*2\.")


def parse_limits(pages, forecast=False):
    """[{"rivers": [str], "lo": int, "hi": int}] from the pages of one bulletin ({"text": ...} per page): the reach of the 10 days
    just past, or with forecast=True the forecast one; [] when that block is absent."""
    text = re.sub(r"\s+", " ", " ".join(p.get("text") or "" for p in pages))
    cut = FORECAST_TABLE.search(text)
    part = text[cut.start():] if forecast and cut else text[:cut.start()] if cut else "" if forecast else text
    m = BLOCK.search(part)
    if not m:
        return []
    return [{"rivers": [re.sub(r"^Sông ", "", r.strip()) for r in rs.split(",")], "lo": int(lo), "hi": int(hi)}
            for rs, lo, hi in LINE.findall(part[m.end():])]
