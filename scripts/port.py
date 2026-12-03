# Register rebuilt tools: python3 scripts/port.py id:ComponentName ...
import re, sys, os
site = 'app/lib/site.js'; tpl = 'app/templates/tool.gjs'
s = open(site).read(); t = open(tpl).read()
for arg in sys.argv[1:]:
    tid, comp = arg.split(':')
    ids = re.search(r"PORTED = new Set\(\[([^\]]*)\]\)", s)
    cur = re.findall(r"'([^']+)'", ids.group(1))
    if tid not in cur:
        cur.append(tid)
        s = s.replace(ids.group(0), "PORTED = new Set([" + ", ".join("'" + x + "'" for x in cur) + "])")
    if f"from '../components/tools/{tid}'" not in t:
        t = t.replace("\n// One entry", f"\nimport {comp} from '../components/tools/{tid}';\n// One entry", 1)
        t = t.replace("const TOOLS = {\n", f"const TOOLS = {{\n  '{tid}': {comp},\n", 1)
    old = f'public/tools/{tid}/index.html'
    if os.path.exists(old):
        os.system(f'git rm -qf {old}')
open(site, 'w').write(s); open(tpl, 'w').write(t)
print(re.search(r"PORTED = new Set\(\[([^\]]*)\]\)", s).group(0))
