"""공식 블로그 RSS 에서 '라운딩 후기'·'코스 상태' 글 최신 3개를 뽑아 data/blog-latest.js 로 저장.
홈(index.html)의 '이번 주 코스 상태' 칸이 이 파일을 읽는다.
쓰는 법:  python tools/블로그최신글.py data/blog-latest.js   /  시험: --selftest
공개 저장소 GitHub Actions 도 매일 같은 파일로 돌린다(.github/workflows/blog-latest.yml)."""
import json, re, sys, urllib.request
from email.utils import parsedate_to_datetime


RSS = "https://rss.blog.naver.com/subaktour.xml"
KEYS = ("라운딩 후기", "코스 상태")


def _txt(s):
    s = re.sub(r"^<!\[CDATA\[(.*)\]\]>$", r"\1", s.strip(), flags=re.S)
    return (s.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"')
             .replace("&#39;", "'").replace("&amp;", "&").strip())


def pick(xml_text, n=3):
    out = []
    for it in re.findall(r"<item>(.*?)</item>", xml_text, re.S):
        def tag(name):
            m = re.search(r"<%s>(.*?)</%s>" % (name, name), it, re.S)
            return _txt(m.group(1)) if m else ""
        t = tag("title")
        if not any(k in t for k in KEYS):
            continue
        u = tag("link").split("?")[0]
        try:
            d = parsedate_to_datetime(tag("pubDate")).date().isoformat()
        except Exception:
            d = ""
        m = re.search(r'<img[^>]*src=["\']?([^"\' >]+)', _txt(tag("description")) + it)
        img = m.group(1) if m else ""
        if img.startswith("http://"):
            img = "https://" + img[7:]
        if "pstatic.net" in img:
            img = img.split("?")[0] + "?type=w2"  # 500px (기본 s3 는 365px)
        out.append({"t": t, "u": u, "d": d, "img": img})
        if len(out) >= n:
            break
    return out


def selftest():
    xml = ("<rss><channel>"
           "<item><title><![CDATA[람차방CC 12월 19일 라운딩 후기, 7시 50분]]></title>"
           "<link><![CDATA[https://blog.naver.com/subaktour/1?fromRss=true]]></link>"
           "<pubDate>Mon, 21 Dec 2026 12:44:11 +0900</pubDate>"
           "<description><![CDATA[<img src=\"https://blogthumb.pstatic.net/a.jpg\">본문]]></description></item>"
           "<item><title><![CDATA[파타야 쇼핑리스트]]></title><link>https://x/2</link>"
           "<pubDate>Sun, 20 Dec 2026 10:00:00 +0900</pubDate></item>"
           "</channel></rss>")
    r = pick(xml)
    assert len(r) == 1, r
    assert r[0]["u"] == "https://blog.naver.com/subaktour/1", r
    assert r[0]["d"] == "2026-12-21", r
    assert r[0]["img"] == "https://blogthumb.pstatic.net/a.jpg?type=w2", r
    assert pick("<rss></rss>") == []
    print("selftest OK")


def main(out_path):
    req = urllib.request.Request(RSS, headers={"User-Agent": "Mozilla/5.0 (blog-latest)"})
    xml = urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "replace")
    posts = pick(xml)
    if not posts:
        print("글이 0개라 파일을 바꾸지 않음")
        return
    body = json.dumps({"updated": posts[0]["d"], "posts": posts}, ensure_ascii=False, indent=1)
    with open(out_path, "w", encoding="utf-8", newline="\n") as f:
        f.write("/* 자동 생성: tools/블로그최신글.py — 직접 고치지 마세요 */\nwindow.SUBAK_BLOG = " + body + ";\n")
    for p in posts:
        print(p["d"], p["t"][:40])


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        selftest()
    else:
        main(sys.argv[1] if len(sys.argv) > 1 else "data/blog-latest.js")
