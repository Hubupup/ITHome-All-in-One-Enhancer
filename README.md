<div align="center">
  
[![English](https://img.shields.io/badge/English-English-blue?style=flat-square)](README_en.md)
  
</div>

<h1 align="center">IT之家 内容优化脚本</h1>
<p align="center">
<strong>一键屏蔽关键词新闻、轮播图、红包弹窗、低质评论及烦人用户，还你清爽阅读体验。</strong>
</p>

<h2>✨ 功能特性</h2>
<ul>
<li>🔇 <strong>关键词屏蔽</strong>：支持单个或多个关键词组成一条规则；标题同时包含该规则中的所有关键词时，自动隐藏新闻和匹配的轮播图。</li>
<li>🎠 <strong>轮播图优化</strong>：移除轮播图中匹配关键词的幻灯片，且不影响剩余幻灯片的自动播放。</li>
<li>📵 <strong>底部横幅自动关闭</strong>：自动点击并关闭"打开APP"底部横幅。</li>
<li>👻 <strong>隐藏"打开APP"图标</strong>：移除右下角悬浮的"打开APP"按钮。</li>
<li>🧧 <strong>红包弹窗移除</strong>：自动删除618/双11等促销红包iframe，彻底告别弹窗。</li>
<li>👎 <strong>低质评论屏蔽</strong>：根据支持/反对比例自动隐藏高反对低支持的低质评论，阈值可配置。</li>
<li>👤 <strong>默认用户名评论屏蔽</strong>：自动隐藏用户名为“软媒新友”或“软媒用户”后紧跟 7 位数字的评论，默认开启，可在评论屏蔽配置中关闭。</li>
<li>🧵 <strong>展开评论页主楼豁免</strong>：在评论展开页中始终显示主评论，主评论下的子评论仍应用黑名单、默认用户名和反对比例规则。</li>
<li>🖼️ <strong>评论图片自动展示</strong>：免登录自动解析并显示评论区图片，多图智能网格排版，点击图片在新标签页查看原始大图。</li>
<li>🚫 <strong>用户黑名单</strong>：评论用户名旁显示"屏蔽"按钮，一键拉黑，该用户所有评论自动隐藏。</li>
<li>📥📤 <strong>黑名单导入/导出</strong>：支持导出为 JSON 文件备份，导入时自动合并去重。</li>
<li>⚙️ <strong>可视化配置面板</strong>：右下角管理按钮，可直接在页面内修改屏蔽关键词、评论屏蔽阈值，无需编辑代码。</li>
<li>🌐 <strong>全站覆盖</strong>：支持首页、热榜、分类等所有移动端子页面 (<code>m.ithome.com/*</code>)。</li>
</ul>

<h2>📸 效果预览</h2>
<table>
<tr>
<th>屏蔽前</th>
<th>屏蔽后</th>
</tr>
<tr>
<td><img src="ITHome_Before.png" alt="屏蔽前"></td>
<td><img src="ITHome_After.png" alt="屏蔽后"></td>
</tr>
<table>
<tr>
<th>面板 & 屏蔽按钮</th>
</tr>
<tr>
<td><img src="ITHome_CommentList.png" alt="面板"></td>
</tr>
</table>
</table>

<h2>🚀 安装方法</h2>
<ol>
<li>安装用户脚本管理器扩展：
<ul>
<li><a href="https://www.tampermonkey.net/" target="_blank">Tampermonkey</a>（推荐）</li>
<li><a href="https://violentmonkey.github.io/" target="_blank">Violentmonkey</a></li>
<li><a href="https://scriptcat.org/" 
target="_blank">Script Cat</a></li>
</ul>
</li>
<li>点击下方手动复制脚本代码：
<ul>
<li><strong>手动安装</strong>：复制本仓库中的 <code>Block_ITHome_Title_Keyword.user.js</code> 文件内容，在脚本管理器中新建脚本并粘贴保存。</li>
</ul>
</li>
<li>刷新 IT之家 页面，立即生效。</li>
</ol>

<h2>🔧 自定义配置</h2>
<p>脚本所有配置均可在页面内通过右下角的<strong>「黑名单」管理按钮</strong>进行修改，修改后自动保存到浏览器本地，无需编辑代码。</p>

<h3>屏蔽关键词</h3>
<p>在右下角管理面板中打开「查看屏蔽关键词」，输入并添加一条规则。单条规则可输入一个关键词，也可输入多个关键词并用空格分隔；标题同时包含该规则中的所有关键词时才会屏蔽。半角空格、全角空格及其他中英文空白均可分隔关键词，保存时会统一为英文半角空格。多条规则之间是“或”的关系，任一规则匹配即会屏蔽。</p>

<h3>评论屏蔽配置</h3>
<ul>
<li><strong>最小互动数</strong>：支持+反对总数达到此值才进行比例判断（默认 4）</li>
<li><strong>反对比例阈值</strong>：反对数 ÷（支持数 + 反对数）× 100% ≥ 此值时屏蔽该评论（默认 80%）</li>
<li><strong>默认用户名屏蔽</strong>：默认开启，隐藏用户名完整匹配“软媒新友”或“软媒用户”后紧跟 7 位数字的评论；可通过复选框启用或停用。</li>
</ul>

<h3>用户黑名单</h3>
<ul>
<li>评论区的用户名旁会显示红色的<strong>「屏蔽」</strong>按钮，点击即可将该用户加入黑名单并自动隐藏其所有评论</li>
<li>黑名单支持<strong>导出</strong>为 JSON 文件备份以及<strong>导入</strong>（智能去重合并与补全）</li>
<li>可在右下角面板中<strong>查看黑名单</strong>，支持输入用户通行证数字ID或用户名快捷移除</li>
</ul>

<h3>手动编辑配置（可选）</h3>
<p>如需直接编辑代码中的默认值，可修改脚本开头的 <code>DEFAULT_KEYWORDS</code> 数组：</p>
<pre><code class="language-javascript">const DEFAULT_KEYWORDS = [];
</code></pre>
<p>首次加载时使用默认值，修改后通过面板保存的配置会覆盖默认值。默认数组中的每个元素是一条规则；如需设置复合规则，可在同一字符串中用空格分隔多个关键词。</p>

<h2>📜 许可证</h2>
<p>MIT License © Hubupup</p>

---

<div align="center">
  
[![English](https://img.shields.io/badge/English-English-blue?style=flat-square)](README_en.md)
  
</div>
