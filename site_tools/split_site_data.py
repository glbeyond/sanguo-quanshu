# -*- coding: utf-8 -*-
# 由 build_yanyi_data.py 在写出 sample.json 之后调用。
# 也可单独重复执行：python3 site_tools/split_site_data.py
# 读取 site/data/sample.json（不改其中任何事实），生成首页轻量索引、分类摘要、词条包和分回原文。
import os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))

def main():
    subprocess.check_call(["node", os.path.join(HERE, "split_site_data.js")])

if __name__ == "__main__":
    main()
