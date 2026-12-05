"""Copy the Broadcast theme assets used by the L.DAY storefront into public/theme with local URLs."""
import os
import re
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "website_backup")
ASSETS = os.path.join(SRC, "cdn", "shop", "t", "160", "assets")
FILES = os.path.join(SRC, "cdn", "shop", "files")
OUT = os.path.join(ROOT, "public", "theme")

os.makedirs(os.path.join(OUT, "fonts"), exist_ok=True)
os.makedirs(os.path.join(OUT, "icons"), exist_ok=True)


def read(path):
    return open(path, encoding="utf-8", errors="ignore").read()


def write(name, text):
    with open(os.path.join(OUT, name), "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def localize(css):
    css = re.sub(r"/cdn/shop/files/([a-z-]+\.(?:woff2|woff|ttf|eot))\?v=\d+", r"/theme/fonts/\1", css)
    css = re.sub(r"url\(\s*['\"]?/cdn/shop/files/[^)'\"]+\.(?:jpg|png|webp)[^)]*\)", "none", css)
    css = re.sub(r"//velascarves\.com/cdn/shop/t/160/assets/([a-z0-9-]+\.svg)\?v=\d+", r"/theme/icons/\1", css)
    return css


for name in ("theme.css", "custom.css", "swatches.css"):
    write(name, localize(read(os.path.join(ASSETS, name))))

for name in ("theme.js", "vendor.js"):
    shutil.copyfile(os.path.join(ASSETS, name), os.path.join(OUT, name))

for font in os.listdir(FILES):
    if re.match(r"(clashdisplay|manrope)-.*\.(woff2|woff|ttf)$", font):
        shutil.copyfile(os.path.join(FILES, font), os.path.join(OUT, "fonts", font))

html = read(os.path.join(SRC, "index.html"))
head = html[: html.find("<body")]
styles = re.findall(r"<style[^>]*>(.*?)</style>", head, re.S)
settings = "/* Theme settings and colour schemes from the Broadcast theme head. */\n" + styles[0] + "\n" + styles[1]
write("settings.css", localize(settings))

shutil.copyfile(os.path.join(SRC, "assets", "brand", "lday.css"), os.path.join(OUT, "brand.css"))
shutil.copyfile(os.path.join(ASSETS, "icon-select.svg"), os.path.join(OUT, "icons", "icon-select.svg"))

ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">{}</svg>\n'
icons = {
    "icon-nav-arrow-left.svg": '<path d="m15 6-6 6 6 6"/>',
    "icon-nav-arrow-right.svg": '<path d="m9 6 6 6-6 6"/>',
    "icon-add-bag.svg": '<path d="m19.26 9.696 1.385 9A2 2 0 0 1 18.67 21H5.33a2 2 0 0 1-1.977-2.304l1.385-9A2 2 0 0 1 6.716 8h10.568a2 2 0 0 1 1.977 1.696zM14 5a2 2 0 1 0-4 0"/><path d="M12 12v6M9 15h6"/>',
    "icon-add-cart.svg": '<path d="M3 4h2l2.4 11.2A2 2 0 0 0 9.36 17h7.78a2 2 0 0 0 1.96-1.6L20.5 8H6"/><path d="M13 9v4M11 11h4"/>',
    "icon-zoom-in.svg": '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/>',
    "icon-zoom-out.svg": '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>',
}
for name, body in icons.items():
    write(os.path.join("icons", name), ICON.format(body))

leftover = []
for name in ("theme.css", "custom.css", "swatches.css", "settings.css"):
    leftover += [(name, u) for u in re.findall(r"url\(([^)]+)\)", read(os.path.join(OUT, name)))
                 if "velascarves" in u or "/cdn/shop" in u]
print("remaining remote refs:", leftover[:20])
print("files:", sorted(os.listdir(OUT)))
