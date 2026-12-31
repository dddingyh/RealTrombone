"""把显示字体（站酷快乐体，SIL OFL 1.1）按界面实际用到的字子集化到 assets/display.woff2。
改了界面文案后重新运行：python3 tools/subset-font.py"""
import glob, re, urllib.parse, urllib.request
text = ''.join(open(f, encoding='utf8').read() for f in ['index.html', *glob.glob('js/*.js')])
chars = ''.join(sorted(set(re.findall(r'[\u4e00-\u9fff×♯♭·–−+]', text)) | set(map(chr, range(33, 127)))))
UA = {'User-Agent': 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/120 Safari/537.36'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
css = get('https://fonts.googleapis.com/css2?family=ZCOOL+KuaiLe&text=' + urllib.parse.quote(chars)).decode()
urls = re.findall(r'url\((https://[^)]+)\)', css)
assert len(urls) == 1, f'期望一个子集文件，得到 {len(urls)}'
data = get(urls[0]); assert data[:4] == b'wOF2'
open('assets/display.woff2', 'wb').write(data)
print(len(chars), '字', len(data), '字节')
