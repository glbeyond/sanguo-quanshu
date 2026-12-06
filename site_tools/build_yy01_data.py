# -*- coding: utf-8 -*-
# 旧入口（只生成第一回）已并入 build_yanyi_data.py（第一至二回）。保留此文件名，运行时直接转到新脚本，避免误把数据覆盖回只有第一回。
import os, runpy
runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), "build_yanyi_data.py"), run_name="__main__")
