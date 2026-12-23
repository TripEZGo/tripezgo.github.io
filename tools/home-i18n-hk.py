"""官網香港繁中版：/zh-hk/index.html、/zh-hk/privacy.html、/zh-hk/terms.html（2026-12-23 加第 6 種語言）。
由 tools/home-i18n.py 讀進來（exec），共用它的 SRC、ROOT、faq_ld、FAQ_LD、set_langs。

**不是複製台灣頁，也不是逐句翻**：版面、區塊、截圖位置都以繁中母版為準，香港版只換「用詞」——
用詞對照在 tools/zh-hk-vocab.json（網路→網絡、照片→相片、帳號→帳戶、隱私→私隱、行事曆→日曆、便利商店→便利店、天→日、使用者→用戶…），
來源是 App 的 zh-Hant-HK 字串（Scripts/i18n/maps，逐條比對 zh-Hant-TW 欄位的系統性差異）。
App 的香港字串是口語粵語（呢、嘅、喺），官網的行銷文與法律文用書面語，只取用詞；整句 App 沒有現成字串的，寫在下面的 HK_FIX（草譯，等人校）。

同一份對照也會產生 assets/js/zh-hk-vocab.js，給瀏覽器端用（assets/js/zh-hk.js）：redesign／home／promo 的腳本在頁面上畫出來的字是台灣用詞，
香港頁在畫面上換成香港用詞，才不會靜態字是香港、腳本蓋上去又變回台灣。

隱私、條款兩頁由繁中那兩頁照同一份用詞產生，法律內容（準據法、引用的法規名稱）一個字不動：只換用詞，不改權利義務。"""

HK_VOCAB_FILE = os.path.join(ROOT, 'tools/zh-hk-vocab.json')
_HK_RULES = json.load(open(HK_VOCAB_FILE, encoding='utf-8'))['rules']
_HK_RE = [(re.compile(p), re.sub(r'\$(\d)', r'\\\1', r)) for p, r in _HK_RULES]


def hk(text):
    for pat, rep in _HK_RE:
        text = pat.sub(rep, text)
    return text


def write_hk_vocab_js():
    out = os.path.join(ROOT, 'assets/js/zh-hk-vocab.js')
    body = ('// 由 tools/home-i18n-hk.py 從 tools/zh-hk-vocab.json 產生。不要手改。\n'
            '// 台灣繁中 → 香港繁中的用詞對照（正規表達式，依序套用）；assets/js/zh-hk.js 讀 globalThis.tzHkRules。\n'
            'globalThis.tzHkRules = ' + json.dumps(_HK_RULES, ensure_ascii=False, separators=(',', ':')) + ';\n')
    if not os.path.exists(out) or open(out, encoding='utf-8').read() != body:
        open(out, 'w', encoding='utf-8').write(body)
        print('wrote assets/js/zh-hk-vocab.js')


# 母版的整段文字 → 香港版（用詞對照處理不了的：這一語才成立的事實、整句重寫）。比對的是文字節點去掉前後空白的原文。
HK_FIX = {
    # 母版這句列的是支援的語言；香港版要列出繁中的兩個地區版
    '繁體中文、簡體中文、英文、日文與韓文。': '繁體中文（台灣、香港）、簡體中文、英文、日文與韓文。',
    # 「勾」單獨出現時用詞對照接不到；App 的香港字串是「剔選」
    '行程卡有封面，待辦直接在卡上勾': '行程卡有封面，待辦直接在卡上剔選',
    # 範例城市：香港的讀者從香港起飛
    '：起點與終點可在不同時區（例如台北起飛、沖繩落地）；全日行程（例如住宿飯店）；待排行程（時間未定）': '：起點與終點可在不同時區（例如香港起飛、沖繩落地）；全日行程（例如住宿酒店）；待排行程（時間未定）',
}

HEAD_HK = dict(title='TripEZGo — 旅行規劃 App｜日曆排行程、旅伴共編',
               desc='TripEZGo 是 iPhone、iPad 的旅行規劃 App：日曆排行程，時間軸排路程，旅伴共編。票券與待辦加在行程上。免註冊、離線可用、免費下載。')

# 兩支腳本的順序：先給規則，再裝上轉換器（它一上場就把已經在頁面上的字掃一遍，並盯著之後腳本畫出來的字）
HK_SCRIPTS = '<script src="/assets/js/zh-hk-vocab.js"></script>\n<script src="/assets/js/zh-hk.js"></script>\n'


def convert_text_nodes(body, fix=None):
    """文字節點與 alt／aria-label／title 套用詞對照；回傳 (body, 沒對上也沒變的簡體字或英文以外的字串數)。"""
    fix = fix or {}

    def tr(t):
        return fix.get(t, hk(t))

    def text(m):
        raw = m.group(1)
        t = raw.strip()
        return '>' + raw.replace(t, tr(t)) + '<' if t else m.group(0)
    body = re.sub(r'>([^<>]+)<', text, body)
    return re.sub(r'(alt|aria-label|title)="([^"]+)"', lambda m: f'{m.group(1)}="{tr(m.group(2))}"', body)


def build_hk_home():
    body = SRC[SRC.index('<body>'):SRC.index('</body>')]
    body = re.sub(r'<!--.*?-->\n?', '', body, flags=re.S)
    body = FAQ_LD.sub('\x01', body)
    # 限時活動的價格列是台灣的 App Store 年訂閱價（NT$1,290 → NT$0）；香港的價格沒有量過，不放一個錯的數字
    body, n = re.subn(r'\n *<div class="price">\s*<s>NT\$1,290</s>.*?</div>', '', body, count=1, flags=re.S)
    assert n == 1, '母版的限時活動價格列變了，香港版要跟著改'
    body = convert_text_nodes(body, HK_FIX)
    body = body.replace('\x01', faq_ld(body))
    body = set_langs(body, 'zh-Hant-HK')
    body = body.replace('href="/featured/?lang=zh"', 'href="/featured/?lang=zh-hk"')
    body = body.replace('href="/privacy.html"', 'href="/zh-hk/privacy.html"').replace('href="/terms.html"', 'href="/zh-hk/terms.html"')
    body = body.replace('class="brand" href="/"', 'class="brand" href="/zh-hk/"')
    body = body.replace('href="/#about"', 'href="/zh-hk/#about"')
    body = body.replace('href="/contact/"', 'href="/zh-hk/contact/"')
    body = body.replace('href="/announcements/"', 'href="/zh-hk/announcements/"')
    head = SRC[:SRC.index('<link rel="stylesheet"')]
    head = head.replace('<html lang="zh-Hant-TW">', '<html lang="zh-Hant-HK">')
    head = re.sub(r'<title>[^<]*</title>', f'<title>{HEAD_HK["title"]}</title>', head)
    for attr in ('name="description"', 'property="og:description"', 'name="twitter:description"'):
        head = re.sub(rf'<meta {attr} content="[^"]*">', f'<meta {attr} content="{HEAD_HK["desc"]}">', head)
    for attr in ('property="og:title"', 'name="twitter:title"'):
        head = re.sub(rf'<meta {attr} content="[^"]*">', f'<meta {attr} content="{HEAD_HK["title"]}">', head)
    head = head.replace('<link rel="canonical" href="https://tripezgo.com/">', '<link rel="canonical" href="https://tripezgo.com/zh-hk/">')
    head = head.replace('<meta property="og:url" content="https://tripezgo.com/">', '<meta property="og:url" content="https://tripezgo.com/zh-hk/">')
    head = head.replace('<meta property="og:locale" content="zh_TW">', '<meta property="og:locale" content="zh_HK">', 1)
    head += HK_SCRIPTS + SRC[SRC.index('<link rel="stylesheet"'):SRC.index('<script type="application/ld+json">')]
    ld = SRC[SRC.index('<script type="application/ld+json">'):]
    ld = ld[:ld.index('</script>') + 9]
    ld = re.sub(r'"description": "[^"]*"', '"description": ' + json.dumps(HEAD_HK['desc'], ensure_ascii=False), ld)
    os.makedirs(os.path.join(ROOT, 'zh-hk'), exist_ok=True)
    open(os.path.join(ROOT, 'zh-hk/index.html'), 'w', encoding='utf-8').write(head + ld + '\n</head>\n' + body + '</body>\n</html>\n')
    print('wrote zh-hk')


# 隱私、條款：頁首頁尾的語言欄與連結也要換成香港版的（這兩頁的語言欄是手寫的，不走首頁的母版）
def build_hk_legal(page):
    src = open(os.path.join(ROOT, page), encoding='utf-8').read()
    cut = src.index('<body>')
    head, body = src[:cut], src[cut:]
    # 文字節點與屬性套用詞；<head> 的 title／description／og 另外處理
    body = convert_text_nodes(body)
    for pat in (r'(<title>)([^<]*)(</title>)', r'(<meta name="description" content=")([^"]*)(">)', r'(<meta property="og:title" content=")([^"]*)(">)',
                r'(<meta property="og:description" content=")([^"]*)(">)', r'(<meta name="twitter:title" content=")([^"]*)(">)',
                r'(<meta name="twitter:description" content=")([^"]*)(">)'):
        head = re.sub(pat, lambda m: m.group(1) + hk(m.group(2)) + m.group(3), head)
    head = head.replace('<html lang="zh-Hant-TW">', '<html lang="zh-Hant-HK">')
    head = head.replace('<meta property="og:locale" content="zh_TW">', '<meta property="og:locale" content="zh_HK">', 1)
    # 頁首頁尾的站內連結指到香港版；之後才換語言欄（欄裡的繁中連結要留在 /privacy.html）
    for a, b in (('href="/privacy.html"', 'href="/zh-hk/privacy.html"'), ('href="/terms.html"', 'href="/zh-hk/terms.html"'),
                 ('class="brand" href="/"', 'class="brand" href="/zh-hk/"'), ('<a class="hide-sm" href="/">', '<a class="hide-sm" href="/zh-hk/">'),
                 ('<li><a href="/">', '<li><a href="/zh-hk/">'), ('href="/#about"', 'href="/zh-hk/#about"'), ('href="/contact/"', 'href="/zh-hk/contact/"')):
        body = body.replace(a, b)
    # 語言欄：把繁中（台灣）放進來，自己拿掉
    body = set_legal_langs(body, page, 'zh-Hant-HK')
    head = head.replace('<link rel="canonical" href="https://tripezgo.com/' + page + '">', '<link rel="canonical" href="https://tripezgo.com/zh-hk/' + page + '">')
    head = head.replace('<meta property="og:url" content="https://tripezgo.com/' + page + '">', '<meta property="og:url" content="https://tripezgo.com/zh-hk/' + page + '">')
    # 腳本放在 </head> 前，跟首頁一樣：腳本在頁面上畫出的字也換成香港用詞（兩頁的內文是靜態的，主要是頁首頁尾與選單）
    head = head.replace('</head>', HK_SCRIPTS + '</head>', 1) if 'zh-hk.js' not in head else head
    os.makedirs(os.path.join(ROOT, 'zh-hk'), exist_ok=True)
    open(os.path.join(ROOT, 'zh-hk', page), 'w', encoding='utf-8').write(head + body)
    print('wrote zh-hk/' + page)


# 隱私、條款頁的語言欄（手寫、沒有首頁那條 set_langs 的版型）：頁首 <details class="lang-menu"> 與頁尾 footer-group--lang。
# 連結指向同一頁的各語版本（/privacy.html → /en/privacy.html …）；簡體中文只有首頁，這兩頁不列（tests/unit/languages.test.mjs 的 HOME_ONLY）。
LEGAL_LANGS = [('zh-Hant', '', '繁體中文（台灣）'), ('zh-Hant-HK', 'zh-hk/', '繁體中文（香港）'), ('en', 'en/', 'English'), ('ja', 'ja/', '日本語'), ('ko', 'ko/', '한국어')]


def legal_langs_block(page, own):
    return [(l, '/' + pre + page, name) for l, pre, name in LEGAL_LANGS if l != own]


def set_legal_langs(body, page, own):
    name = next(n for l, _, n in LEGAL_LANGS if l == own)
    others = legal_langs_block(page, own)
    head_re = re.compile(r'(<details class="lang-menu">\n        <summary>)[^<]*(</summary>\n        <div class="lang-list">\n)(.*?)(\n        </div>\n      </details>)', re.S)
    foot_re = re.compile(r'(footer-group--lang">\n            <h2 class="footer-heading">[^<]*</h2>\n            <ul>\n)(.*?)(\n            </ul>)', re.S)
    body, n1 = head_re.subn(lambda m: m.group(1) + name + m.group(2) + '\n'.join(
        f'          <a class="lang" href="{h}" hreflang="{l}" lang="{l}">{t}</a>' for l, h, t in others) + m.group(4), body, count=1)
    body, n2 = foot_re.subn(lambda m: m.group(1) + '\n'.join(
        f'              <li><a href="{h}" hreflang="{l}" lang="{l}">{t}</a></li>' for l, h, t in others) + m.group(3), body, count=1)
    assert n1 == 1 and n2 == 1, page + '：語言欄的結構變了，這裡要跟著改'
    return body


write_hk_vocab_js()
build_hk_home()
build_hk_legal('privacy.html')
build_hk_legal('terms.html')
