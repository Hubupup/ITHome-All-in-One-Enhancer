// ==UserScript==
// @name         手机网页IT之家 综合优化（关键词屏蔽+免登录显示大图+去广告+用户黑名单）
// @name:en      ITome block keyword + moveout fuck AD + userblacklist
// @namespace    https://github.com/Hubupup/Block_ITHome_Title_Keyword/
// @version      5.2
// @description  屏蔽指定关键词新闻，评论区图片免登录自动显示与大图浏览，关闭底部横幅，隐藏打开APP图标，移除红包iframe，根据通行证ID屏蔽黑名单
// @description:en Block keyword news, remove banner ads, auto-hide popups, blacklist users by ID, auto-display comment images without login
// @author       Hubupup
// @match        https://m.ithome.com/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // ==================== 默认配置（可通过面板修改，保存在 localStorage） ====================
    const DEFAULT_KEYWORDS = [];
    const DEFAULT_MIN_INTERACTION = 4;
    const DEFAULT_DOWNVOTE_RATIO = 80;

    const STORAGE_KEYWORDS = 'ithome_block_keywords';
    const STORAGE_MIN_INTERACTION = 'ithome_comment_min_interaction';
    const STORAGE_DOWNVOTE_RATIO = 'ithome_comment_downvote_percent';
    const LEGACY_STORAGE_DOWNVOTE_RATIO = 'ithome_comment_downvote_ratio';
    const STORAGE_BLOCK_DEFAULT_USERS = 'ithome_block_default_users';
    const STORAGE_BLOCK_AD_ARTICLES = 'ithome_block_ad_articles';

    function shouldBlockDefaultUsers() {
        return localStorage.getItem(STORAGE_BLOCK_DEFAULT_USERS) !== 'false';
    }

    function shouldBlockAdArticles() {
        return localStorage.getItem(STORAGE_BLOCK_AD_ARTICLES) !== 'false';
    }

    function getKeywords() {
        try {
            const data = localStorage.getItem(STORAGE_KEYWORDS);
            if (!data) return [...DEFAULT_KEYWORDS];
            const parsed = JSON.parse(data);
            return Array.isArray(parsed) ? parsed : [...DEFAULT_KEYWORDS];
        } catch (e) { return [...DEFAULT_KEYWORDS]; }
    }
    function saveKeywords(list) { localStorage.setItem(STORAGE_KEYWORDS, JSON.stringify(list)); }

    function getMinInteraction() {
        const v = localStorage.getItem(STORAGE_MIN_INTERACTION);
        const n = v !== null ? parseInt(v, 10) : DEFAULT_MIN_INTERACTION;
        return isNaN(n) ? DEFAULT_MIN_INTERACTION : n;
    }
    function saveMinInteraction(val) { localStorage.setItem(STORAGE_MIN_INTERACTION, String(val)); }

    function getDownvoteRatio() {
        const v = localStorage.getItem(STORAGE_DOWNVOTE_RATIO);
        if (v !== null) {
            const n = parseFloat(v);
            return isNaN(n) ? DEFAULT_DOWNVOTE_RATIO : n;
        }

        // 兼容旧版“反对数 ÷ 支持数”阈值，换算为反对数占总互动数的百分比。
        const legacyValue = localStorage.getItem(LEGACY_STORAGE_DOWNVOTE_RATIO);
        if (legacyValue !== null) {
            const legacyRatio = parseFloat(legacyValue);
            const percent = !isNaN(legacyRatio) && legacyRatio >= 0
                ? legacyRatio / (1 + legacyRatio) * 100
                : DEFAULT_DOWNVOTE_RATIO;
            saveDownvoteRatio(percent);
            localStorage.removeItem(LEGACY_STORAGE_DOWNVOTE_RATIO);
            return percent;
        }
        return DEFAULT_DOWNVOTE_RATIO;
    }
    function saveDownvoteRatio(val) { localStorage.setItem(STORAGE_DOWNVOTE_RATIO, String(val)); }

    // ==================== 用户黑名单配置 ====================
    const BLACKLIST_STORAGE_KEY = 'ithome_user_blacklist';

    function normalizeBlacklistItem(item) {
        if (!item) return null;
        if (typeof item === 'string') {
            const name = item.trim();
            return name ? [name, '', ''] : null;
        }
        if (Array.isArray(item)) {
            const name = String(item[0] || '').trim();
            const id = String(item[1] || '').trim();
            const href = String(item[2] || '').trim();
            return (name || id) ? [name, id, href] : null;
        }
        if (typeof item === 'object') {
            const name = String(item['user-name'] || item.username || item.name || '').trim();
            const id = String(item['软媒通行证数字ID'] || item.userId || item.id || '').trim();
            const href = String(item.href || item.url || '').trim();
            return (name || id) ? [name, id, href] : null;
        }
        return null;
    }

    function getBlacklist() {
        try {
            const data = localStorage.getItem(BLACKLIST_STORAGE_KEY);
            if (!data) return [];
            const parsed = JSON.parse(data);
            if (!Array.isArray(parsed)) return [];
            return parsed.map(normalizeBlacklistItem).filter(Boolean);
        } catch (e) {
            return [];
        }
    }

    function saveBlacklist(list) {
        localStorage.setItem(BLACKLIST_STORAGE_KEY, JSON.stringify(list));
    }

    function addToBlacklist(username, userId, href) {
        const list = getBlacklist();
        let exists = false;
        if (userId) {
            exists = list.some(item => item[1] === userId);
        } else if (username) {
            exists = list.some(item => item[0] === username);
        }
        if (!exists) {
            list.push([username || '', userId || '', href || '']);
            saveBlacklist(list);
            console.log('[屏蔽] 已加入黑名单:', username, 'ID:', userId, 'href:', href);
        }
    }

    function removeFromBlacklist(target) {
        const targetId = typeof target === 'object' ? target.userId : target;
        const targetName = typeof target === 'object' ? target.username : target;

        const list = getBlacklist().filter(item => {
            if (targetId && item[1] === targetId) return false;
            if (targetName && item[0] === targetName) return false;
            return true;
        });
        saveBlacklist(list);
        console.log('[屏蔽] 已从黑名单移除:', targetName || targetId);
    }

    function isBlacklisted(info) {
        const list = getBlacklist();
        if (typeof info === 'string') {
            return list.some(item => (item[1] && item[1] === info) || item[0] === info);
        }
        if (info && info.userId) {
            return list.some(item => item[1] === info.userId);
        }
        return false;
    }

    function exportBlacklist() {
        const list = getBlacklist();
        const text = JSON.stringify(list, null, 2);
        const blob = new Blob([text], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'ithome_blacklist.json';
        a.click();
        URL.revokeObjectURL(url);
        console.log('[屏蔽] 黑名单已导出，共', list.length, '个用户');
    }

    const SHARED_BLACKLIST_URL = 'https://raw.githubusercontent.com/Hubupup/ITHome-All-in-One-Enhancer/refs/heads/main/Public_Blacklist.json';

    function mergeImportedBlacklist(imported) {
        if (!Array.isArray(imported)) throw new Error('黑名单格式错误，应为 JSON 数组。');
        const current = getBlacklist();
        const normalizedImported = imported.map(normalizeBlacklistItem).filter(Boolean);

        const mergedMap = new Map();
        current.forEach(item => {
            const key = item[1] ? `id_${item[1]}` : `name_${item[0]}`;
            mergedMap.set(key, item);
        });

        let addedCount = 0;
        normalizedImported.forEach(item => {
            const idKey = item[1] ? `id_${item[1]}` : null;
            const nameKey = item[0] ? `name_${item[0]}` : null;
            if (idKey && mergedMap.has(idKey)) {
                const exist = mergedMap.get(idKey);
                if (!exist[0] && item[0]) exist[0] = item[0];
                if (!exist[2] && item[2]) exist[2] = item[2];
            } else if (nameKey && mergedMap.has(nameKey)) {
                const exist = mergedMap.get(nameKey);
                if (item[1]) {
                    mergedMap.delete(nameKey);
                    exist[1] = item[1];
                    if (item[2]) exist[2] = item[2];
                    mergedMap.set(`id_${item[1]}`, exist);
                }
            } else {
                const newKey = idKey || nameKey;
                if (newKey) { mergedMap.set(newKey, item); addedCount++; }
            }
        });
        const merged = Array.from(mergedMap.values());
        saveBlacklist(merged);
        alert(`黑名单导入成功！新增 ${addedCount} 个用户，共 ${merged.length} 个用户。`);
        console.log('[屏蔽] 黑名单已导入，共', merged.length, '个用户');
        applyBlacklistToComments(document.body);
    }

    async function importSharedBlacklist() {
        try {
            const response = await fetch(SHARED_BLACKLIST_URL, { cache: 'no-cache' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            mergeImportedBlacklist(await response.json());
        } catch (err) {
            alert('共享黑名单获取失败，请确认可以访问 GitHub 后重试。\n' + err.message);
        }
    }

    function importBlacklist() {
        const mask = document.createElement('div');
        mask.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;';
        const dialog = document.createElement('div');
        dialog.style.cssText = 'width:100%;max-width:320px;background:#fff;border-radius:10px;padding:18px;box-shadow:0 4px 20px rgba(0,0,0,0.25);';
        const title = document.createElement('div');
        title.textContent = '选择导入方式';
        title.style.cssText = 'font-size:16px;font-weight:bold;color:#333;margin-bottom:8px;';
        const hint = document.createElement('div');
        hint.textContent = '导入共享名单需要能够正常访问 Github.com。';
        hint.style.cssText = 'font-size:12px;color:#888;margin-bottom:14px;';
        const makeButton = (label, action) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.style.cssText = 'width:100%;padding:10px;margin-top:6px;border:0;border-radius:6px;background:#f2f2f2;color:#333;font-size:14px;cursor:pointer;';
            button.onclick = () => { mask.remove(); action(); };
            return button;
        };
        dialog.append(title, hint,
            makeButton('本地导入', openLocalFilePicker),
            makeButton('导入共享名单', importSharedBlacklist),
            makeButton('取消', () => {}));
        mask.appendChild(dialog);
        mask.onclick = e => { if (e.target === mask) mask.remove(); };
        document.body.appendChild(mask);
    }

    function openLocalFilePicker() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                try {
                    const imported = JSON.parse(ev.target.result);
                    mergeImportedBlacklist(imported);
                } catch (err) {
                    alert('导入失败：' + err.message);
                }
            };
            reader.readAsText(file);
        };
        input.click();
    }

    function parseKeywordRule(rule) {
        return String(rule || '').split(/[\s\u3000]+/).filter(Boolean);
    }

    function matchesKeywordRules(title) {
        return getKeywords().some(rule => {
            const terms = parseKeywordRule(rule);
            return terms.length > 0 && terms.every(term => title.includes(term));
        });
    }

    // ==================== 新闻列表屏蔽 ====================
    function blockList(titleEl) {
        const text = titleEl.innerText.trim();
        if (matchesKeywordRules(text)) {
            const item = titleEl.closest('.placeholder, .news-item');
            if (item) {
                item.style.display = 'none';
                console.log('[屏蔽] 列表隐藏:', text);
            }
        }
    }

    function blockAdArticles(root = document) {
        if (!shouldBlockAdArticles()) return;
        const cards = [];
        if (root.nodeType === 1 && root.matches('.placeholder, .news-item')) cards.push(root);
        root.querySelectorAll?.('.placeholder, .news-item').forEach(card => cards.push(card));
        cards.forEach(card => {
            const badge = card.querySelector('.tip.tip-gray');
            if (badge?.textContent.trim() === '广告') card.style.display = 'none';
        });
    }

    // ==================== 轮播图屏蔽 ====================
    let bannerRetryTimer = null;
    let bannerRetryAttempts = 0;
    const BANNER_RETRY_MAX = 20;

    function restartAutoplay(swiper) {
        if (!swiper || !swiper.params || !swiper.autoplay) return;
        if (swiper.params.autoplay && swiper.params.autoplay.enabled !== false) {
            swiper.autoplay.stop();
            setTimeout(() => {
                swiper.autoplay.start();
                console.log('[屏蔽] 自动播放已重启');
            }, 100);
        }
    }

    function getSlideTitle(slide) {
        const titleEl = slide.querySelector('.slide-title');
        const imgEl = slide.querySelector('img[aria-label]');
        const title = titleEl?.textContent?.trim();
        const ariaLabel = imgEl?.getAttribute('aria-label')?.trim();
        return title || ariaLabel || '';
    }

    function blockAllBanners() {
        if (bannerRetryTimer) {
            clearTimeout(bannerRetryTimer);
            bannerRetryTimer = null;
        }

        let needsRetry = false;

        document.querySelectorAll('.banner-swiper-container').forEach(container => {
            const swiper = container.swiper;
            if (!swiper) {
                const hasMatch = [...container.querySelectorAll('.swiper-slide')]
                    .some(slide => matchesKeywordRules(getSlideTitle(slide)));
                if (hasMatch) needsRetry = true;
                return;
            }

            let removedAny = false;

            // removeSlide() 在 loop 模式下会重建克隆节点并重新编号，
            // 所以每次删除后都必须重新查询当前 DOM，不能缓存旧索引。
            for (let guard = 0; guard < 50; guard++) {
                const slides = [
                    ...container.querySelectorAll(
                        '.swiper-slide:not(.swiper-slide-duplicate):not(.swiper-slide-blank)'
                    )
                ];

                const target = slides.find(slide => {
                    return slide.isConnected && matchesKeywordRules(getSlideTitle(slide));
                });
                if (!target) break;

                const text = getSlideTitle(target);
                const rawIndex = target.getAttribute('data-swiper-slide-index');
                if (rawIndex === null) break;

                const index = Number(rawIndex);
                if (!Number.isInteger(index)) break;

                console.log('[屏蔽] 轮播图命中:', text, '索引:', index);

                const beforeCount = swiper.slides?.length || 0;

                try {
                    swiper.removeSlide(index);
                } catch (e) {
                    console.warn('[屏蔽] removeSlide 异常，改用 DOM 移除', e);
                    target.remove();
                    swiper.update();
                    removedAny = true;
                    break;
                }

                const afterCount = swiper.slides?.length || 0;
                if (!target.isConnected || afterCount < beforeCount) {
                    console.log('[屏蔽] Swiper.removeSlide 成功');
                    removedAny = true;
                } else {
                    console.warn('[屏蔽] removeSlide 未生效，停止本次重试');
                    break;
                }
            }

            if (removedAny) restartAutoplay(swiper);
        });

        if (needsRetry) {
            if (bannerRetryAttempts < BANNER_RETRY_MAX) {
                bannerRetryAttempts++;
                bannerRetryTimer = setTimeout(blockAllBanners, 500);
            }
        } else {
            bannerRetryAttempts = 0;
        }
    }

    // ==================== 底部横幅自动关闭 ====================
    function autoCloseBanner() {
        const closeBtn = document.querySelector('.open-app-banner .close-btn');
        if (closeBtn && !closeBtn.dataset.autoClosed) {
            closeBtn.click();
            closeBtn.dataset.autoClosed = 'true';
            console.log('[屏蔽] 自动关闭底部横幅');
        }
    }

    // ==================== 隐藏右下角"打开APP"图标 ====================
    function hideOpenAppIcon() {
        const openAppLink = document.querySelector('.fixed-btn .open-app-a');
        if (openAppLink && openAppLink.style.display !== 'none') {
            openAppLink.style.display = 'none';
            console.log('[屏蔽] 已隐藏右下角"打开APP"图标');
        }
    }

    // ==================== 屏蔽红包 iframe ====================
    function blockHongbaoIframe() {
        const iframes = document.querySelectorAll('iframe[src*="hongbao"]');
        iframes.forEach(iframe => {
            if (!iframe.dataset.blocked) {
                iframe.remove();
                iframe.dataset.blocked = 'true';
                console.log('[屏蔽] 已移除红包 iframe');
            }
        });
    }

    // ==================== 评论屏蔽 ====================
    const COMMENT_ITEM_SELECTOR = '.comment-item, li.placeholder.main-floor, li.placeholder.deputy-floor, li:has(.user-name)';
    const VOTE_CONTAINER_SELECTOR = '.comment-vote, .review-footer, [class*="vote"], [class*="zan"], [class*="support"]';
    const VOTE_TEXT_SELECTOR = '.stand-by, .oppose, .comment-vote span, [class*="vote"] span, [class*="zan"] span, [class*="support"] span';

    function isSpreadMainComment(element) {
        if (!/^\/comment\/spread(?:\/|$)/.test(window.location.pathname)) return false;
        const commentItem = element?.closest(COMMENT_ITEM_SELECTOR);
        return Boolean(commentItem?.matches('li.placeholder.main-floor'));
    }

    function parseVoteCount(text) {
        const match = text.match(/\d+/);
        return match ? parseInt(match[0], 10) : 0;
    }

    function shouldBlockComment(upvotes, downvotes) {
        const total = upvotes + downvotes;
        if (total < getMinInteraction()) return false;
        const downvotePercent = total > 0 ? downvotes / total * 100 : 0;
        return downvotePercent >= getDownvoteRatio();
    }

    function blockComment(commentItem) {
        if (commentItem.dataset.commentBlocked) return;
        commentItem.dataset.commentBlocked = 'true';
        commentItem.style.display = 'none';
        const userEl = commentItem.querySelector('.comment-header, .username, [class*="name"]');
        const userName = userEl ? userEl.innerText.trim().split(' ')[0] : '未知用户';
        console.log(`[屏蔽] 评论已隐藏: ${userName} (支持:${commentItem.dataset.upvotes}, 反对:${commentItem.dataset.downvotes}, 比例:${commentItem.dataset.ratio})`);
    }

    function processCommentVotes(voteContainer) {
        const spans = voteContainer.querySelectorAll('span');
        let upvotes = 0;
        let downvotes = 0;
        let hasUpvoteText = false;
        let hasDownvoteText = false;

        spans.forEach(span => {
            const text = span.innerText.trim();
            if (text.includes('支持')) {
                hasUpvoteText = true;
                upvotes = parseVoteCount(text);
            } else if (text.includes('反对')) {
                hasDownvoteText = true;
                downvotes = parseVoteCount(text);
            }
        });

        if (!hasUpvoteText && !hasDownvoteText) return;
        const commentItem = voteContainer.closest(COMMENT_ITEM_SELECTOR);
        if (!commentItem || isSpreadMainComment(commentItem)) return;

        const voteSignature = `${upvotes}:${downvotes}`;
        if (commentItem.dataset.voteSignature === voteSignature) return;
        commentItem.dataset.voteSignature = voteSignature;
        commentItem.dataset.upvotes = upvotes;
        commentItem.dataset.downvotes = downvotes;
        const ratio = upvotes + downvotes > 0 ? (downvotes / (upvotes + downvotes) * 100).toFixed(1) : '0';
        commentItem.dataset.ratio = `${ratio}%`;

        if (shouldBlockComment(upvotes, downvotes)) {
            blockComment(commentItem);
        }
    }

    function scanComments(root) {
        if (!root) return;

        const voteTextElements = [];
        if (root.nodeType === 1 && root.matches(VOTE_TEXT_SELECTOR)) {
            voteTextElements.push(root);
        }
        root.querySelectorAll?.(VOTE_TEXT_SELECTOR).forEach(el => voteTextElements.push(el));

        const processedContainers = new Set();
        voteTextElements.forEach(el => {
            const text = el.innerText.trim();
            if (!text.includes('支持') && !text.includes('反对')) return;

            const voteContainer = el.closest(VOTE_CONTAINER_SELECTOR);
            if (!voteContainer || processedContainers.has(voteContainer)) return;
            processedContainers.add(voteContainer);
            processCommentVotes(voteContainer);
        });
    }

    // ==================== 评论区自动显示图片 ====================
    function decodeBase64(str) {
        if (!str) return '';
        try {
            return decodeURIComponent(escape(atob(str)));
        } catch (e) {
            try {
                return atob(str);
            } catch (err) {
                return '';
            }
        }
    }

    function createCommentImageElement(imgUrl, totalImgs) {
        const link = document.createElement('a');
        link.className = 'cmt-img-preview-link';
        link.href = imgUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.title = '点击新页面查看大图';

        // 样式适配：单张图自适应限制最大宽高；多张图九宫格/四宫格
        if (totalImgs === 1) {
            link.style.cssText = 'display:inline-block;max-width:min(100%, 280px);max-height:280px;border-radius:6px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.12);background:#f2f2f2;cursor:pointer;line-height:0;margin:4px 0;';
        } else {
            const is2Col = (totalImgs === 2 || totalImgs === 4);
            const widthStyle = is2Col ? 'width:calc(50% - 4px);max-width:130px;' : 'width:calc(33.333% - 4px);max-width:95px;';
            link.style.cssText = `display:inline-block;${widthStyle}aspect-ratio:1/1;border-radius:6px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.12);background:#f2f2f2;cursor:pointer;flex-shrink:0;line-height:0;margin:1px 0;`;
        }

        const img = document.createElement('img');
        img.src = imgUrl;
        img.alt = '评论图片';
        img.loading = 'lazy';
        if (totalImgs === 1) {
            img.style.cssText = 'display:block;max-width:100%;max-height:280px;width:auto;height:auto;object-fit:contain;border-radius:6px;';
        } else {
            img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:6px;display:block;';
        }

        img.onerror = () => {
            link.style.display = 'inline-flex';
            link.style.alignItems = 'center';
            link.style.justifyContent = 'center';
            link.style.padding = '8px';
            link.style.color = '#999';
            link.style.fontSize = '11px';
            link.textContent = '[图片加载失败，点击打开]';
        };

        link.onclick = (e) => {
            e.stopPropagation();
        };

        link.appendChild(img);
        return link;
    }

    function renderCommentImages(root) {
        if (!root) return;

        // 1. 处理 .post-img-list 容器中的图片组（主评论区与楼中楼）
        const imgLists = root.querySelectorAll ? root.querySelectorAll('.post-img-list') : [];
        imgLists.forEach(listEl => {
            if (listEl.dataset.imagesRendered) return;
            const placeholders = Array.from(listEl.querySelectorAll('.img-placeholder[data-s], [data-s]'));
            if (placeholders.length === 0) return;

            const total = placeholders.length;
            listEl.style.display = 'flex';
            listEl.style.flexWrap = 'wrap';
            listEl.style.gap = '6px';
            listEl.style.marginTop = '8px';
            listEl.style.marginBottom = '6px';

            placeholders.forEach(placeholder => {
                const b64 = placeholder.getAttribute('data-s');
                const imgUrl = decodeBase64(b64);
                if (imgUrl) {
                    const imgEl = createCommentImageElement(imgUrl, total);
                    placeholder.dataset.imgRendered = 'true';
                    placeholder.replaceWith(imgEl);
                }
            });

            listEl.dataset.imagesRendered = 'true';
        });

        // 2. 兜底处理未在 .post-img-list 内的孤立 .img-placeholder
        const standalone = root.querySelectorAll ? root.querySelectorAll('.img-placeholder[data-s]:not([data-img-rendered])') : [];
        standalone.forEach(placeholder => {
            if (placeholder.dataset.imgRendered) return;
            const b64 = placeholder.getAttribute('data-s');
            const imgUrl = decodeBase64(b64);
            if (imgUrl) {
                const imgEl = createCommentImageElement(imgUrl, 1);
                placeholder.dataset.imgRendered = 'true';
                placeholder.replaceWith(imgEl);
            }
        });
    }

    // ==================== 用户黑名单屏蔽 ====================
    function getUserInfo(nameEl) {
        if (!nameEl) return { username: '', userId: '', href: '' };
        const username = nameEl.innerText ? nameEl.innerText.trim() : '';
        let linkEl = nameEl.closest('a') || nameEl.parentElement?.closest('a') || (nameEl.tagName === 'A' ? nameEl : null);

        let href = '';
        let title = '';

        if (linkEl) {
            href = linkEl.getAttribute('href') || linkEl.href || '';
            title = linkEl.getAttribute('title') || linkEl.title || '';
        }

        // 如果当前链接无 title，尝试从同一评论项中提取头像或用户信息链接的 title
        if (!title) {
            const li = nameEl.closest('li');
            if (li) {
                const anyUserLink = li.querySelector('a[title*="数字ID"]') || li.querySelector('a[title*="通行证"]');
                if (anyUserLink) {
                    title = anyUserLink.getAttribute('title') || anyUserLink.title || '';
                    if (!href) href = anyUserLink.getAttribute('href') || anyUserLink.href || '';
                }
            }
        }

        let userId = '';
        if (title) {
            const m = title.match(/(?:数字ID[：:]\s*)(\d+)/i) || title.match(/\d+/);
            if (m) {
                userId = m[1] || m[0] || '';
            }
        }

        return { username, userId, href };
    }

    function checkAndUpdateBlacklist(info) {
        if (!info) return false;
        const list = getBlacklist();
        let updated = false;
        let isBlocked = false;

        // 1. 根据软媒通行证数字ID进行屏蔽
        if (info.userId) {
            if (list.some(item => item[1] === info.userId)) {
                isBlocked = true;
            }
        }

        if (updated) {
            saveBlacklist(list);
        }

        return isBlocked;
    }

    function hideUserComments(info) {
        document.querySelectorAll('.user-name').forEach(el => {
            if (isSpreadMainComment(el)) return;
            const otherInfo = getUserInfo(el);
            const matchId = info.userId && otherInfo.userId === info.userId;
            const matchName = !info.userId && info.username && otherInfo.username === info.username;
            if (matchId || matchName) {
                const btn = el.parentNode?.querySelector('.block-user-btn');
                if (btn) {
                    btn.textContent = '已屏蔽';
                    btn.style.background = '#999';
                }
                const li = el.closest('li');
                if (li && !li.dataset.userBlacklisted) {
                    li.dataset.userBlacklisted = 'true';
                    li.style.display = 'none';
                }
            }
        });
    }

    function restoreUserComments(target) {
        const targetId = typeof target === 'object' ? target.userId : target;
        const targetName = typeof target === 'object' ? target.username : target;
        document.querySelectorAll('.user-name').forEach(el => {
            if (isSpreadMainComment(el)) return;
            const otherInfo = getUserInfo(el);
            const matchId = targetId && otherInfo.userId === targetId;
            const matchName = targetName && otherInfo.username === targetName;
            if (matchId || matchName) {
                const btn = el.parentNode?.querySelector('.block-user-btn');
                if (btn) {
                    btn.textContent = '屏蔽';
                    btn.style.background = '#d22222';
                }
                const li = el.closest('li');
                if (li && li.dataset.userBlacklisted) {
                    delete li.dataset.userBlacklisted;
                    li.style.display = '';
                }
            }
        });
    }

    function addBlockButton(nameEl, info) {
        if (nameEl.dataset.blockBtnAdded) return;
        nameEl.dataset.blockBtnAdded = 'true';

        if (!info) info = getUserInfo(nameEl);
        if (!info.username && !info.userId) return;

        const isBlocked = checkAndUpdateBlacklist(info);

        const btn = document.createElement('span');
        btn.className = 'block-user-btn';
        btn.style.cssText = 'display:inline-block;margin-left:6px;padding:1px 6px;font-size:10px;color:#fff;background:#d22222;border-radius:3px;cursor:pointer;vertical-align:middle;line-height:1.6;user-select:none;';

        if (isBlocked) {
            btn.textContent = '已屏蔽';
            btn.style.background = '#999';
        } else {
            btn.textContent = '屏蔽';
        }

        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const currentInfo = getUserInfo(nameEl);
            const currentlyBlocked = isBlacklisted(currentInfo);

            if (currentlyBlocked) {
                const label = currentInfo.userId ? `"${currentInfo.username}" (ID: ${currentInfo.userId})` : `"${currentInfo.username}"`;
                if (confirm(`确定将 ${label} 从黑名单移除吗？`)) {
                    removeFromBlacklist(currentInfo);
                    restoreUserComments(currentInfo);
                }
            } else {
                const label = currentInfo.userId ? `"${currentInfo.username}" (ID: ${currentInfo.userId})` : `"${currentInfo.username}"`;
                if (confirm(`确定将 ${label} 加入黑名单吗？该用户的所有评论将被隐藏。`)) {
                    addToBlacklist(currentInfo.username, currentInfo.userId, currentInfo.href);
                    hideUserComments(currentInfo);
                }
            }
        });

        nameEl.parentNode.insertBefore(btn, nameEl.nextSibling);
    }

    function blockBlacklistedUserComment(nameEl, info) {
        if (isSpreadMainComment(nameEl)) return;
        if (!info) info = getUserInfo(nameEl);
        const isBlocked = checkAndUpdateBlacklist(info);
        if (!isBlocked) return;
        const li = nameEl.closest('li');
        if (li && !li.dataset.userBlacklisted) {
            li.dataset.userBlacklisted = 'true';
            li.style.display = 'none';
            console.log(`[屏蔽] 黑名单用户评论已隐藏: ${info.username} (ID: ${info.userId || '无'})`);
        }
    }

    function blockDefaultUsernameComment(nameEl, info) {
        if (isSpreadMainComment(nameEl)) return;
        if (!shouldBlockDefaultUsers() || !info?.username) return;
        if (!/^(?:软媒新友|软媒用户)\d{7}$/.test(info.username)) return;

        const li = nameEl.closest('li');
        if (li && !li.dataset.defaultUsernameBlocked) {
            li.dataset.defaultUsernameBlocked = 'true';
            li.style.display = 'none';
            console.log(`[屏蔽] 默认用户名评论已隐藏: ${info.username}`);
        }
    }

    function applyBlacklistToComments(root) {
        const nameEls = root.querySelectorAll ? root.querySelectorAll('.user-name') : [];
        nameEls.forEach(el => {
            if (isSpreadMainComment(el)) return;
            const info = getUserInfo(el);
            addBlockButton(el, info);
            blockDefaultUsernameComment(el, info);
            blockBlacklistedUserComment(el, info);
        });
    }

    // ==================== 黑名单管理弹窗 ====================
    function openBlacklistModal() {
        const existing = document.getElementById('ithome-blacklist-modal-mask');
        if (existing) existing.remove();

        const mask = document.createElement('div');
        mask.id = 'ithome-blacklist-modal-mask';
        mask.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.55);z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;';

        const card = document.createElement('div');
        card.style.cssText = 'background:#fff;border-radius:10px;width:100%;max-width:380px;max-height:80vh;display:flex;flex-direction:column;box-shadow:0 8px 24px rgba(0,0,0,0.25);overflow:hidden;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';

        // 头部 Header
        const header = document.createElement('div');
        header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid #eee;';
        const title = document.createElement('div');
        title.style.cssText = 'font-size:15px;font-weight:600;color:#333;';
        const closeBtn = document.createElement('div');
        closeBtn.style.cssText = 'font-size:20px;color:#999;cursor:pointer;line-height:1;padding:0 4px;user-select:none;';
        closeBtn.innerHTML = '&times;';
        closeBtn.onclick = () => mask.remove();
        header.appendChild(title);
        header.appendChild(closeBtn);

        // 列表 List（可独立滚动）
        const listContainer = document.createElement('div');
        listContainer.style.cssText = 'flex:1;overflow-y:auto;padding:8px 16px;max-height:48vh;-webkit-overflow-scrolling:touch;';

        function renderList() {
            const list = getBlacklist();
            title.textContent = `黑名单列表 (${list.length}人)`;

            // 同步更新管理菜单中的总数
            const listCount = document.querySelector('#blacklist-menu > div:first-child');
            if (listCount) {
                listCount.textContent = `黑名单: ${list.length} 人`;
            }

            listContainer.innerHTML = '';
            if (list.length === 0) {
                const empty = document.createElement('div');
                empty.style.cssText = 'text-align:center;color:#999;font-size:13px;padding:30px 0;';
                empty.textContent = '暂无黑名单用户';
                listContainer.appendChild(empty);
                return;
            }

            list.forEach(item => {
                const row = document.createElement('div');
                row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f2f2f2;gap:8px;';

                const infoDiv = document.createElement('div');
                infoDiv.style.cssText = 'display:flex;flex-direction:column;overflow:hidden;flex:1;';

                const nameSpan = document.createElement('div');
                nameSpan.style.cssText = 'font-size:13px;font-weight:500;color:#333;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                nameSpan.textContent = item[0] || '未知用户名';

                const idSpan = document.createElement('div');
                idSpan.style.cssText = 'font-size:11px;color:#888;margin-top:2px;';
                idSpan.textContent = item[1] ? `ID: ${item[1]}` : '待匹配通行证ID';

                infoDiv.appendChild(nameSpan);
                infoDiv.appendChild(idSpan);

                const delBtn = document.createElement('button');
                delBtn.style.cssText = 'padding:3px 10px;font-size:11px;color:#d22222;background:#fff;border:1px solid #d22222;border-radius:4px;cursor:pointer;flex-shrink:0;';
                delBtn.textContent = '移除';
                delBtn.onclick = () => {
                    const target = item[1] || item[0];
                    removeFromBlacklist(target);
                    restoreUserComments(target);
                    renderList();
                };

                row.appendChild(infoDiv);
                row.appendChild(delBtn);
                listContainer.appendChild(row);
            });
        }

        renderList();

        // 底部 Footer（批量输入与关闭）
        const footer = document.createElement('div');
        footer.style.cssText = 'padding:12px 16px;border-top:1px solid #eee;background:#fafafa;display:flex;flex-direction:column;gap:8px;';

        const inputRow = document.createElement('div');
        inputRow.style.cssText = 'display:flex;gap:6px;align-items:center;';

        const batchInput = document.createElement('input');
        batchInput.type = 'text';
        batchInput.placeholder = '输入ID或用户名(逗号分隔)';
        batchInput.style.cssText = 'flex:1;min-width:0;padding:6px 8px;font-size:12px;border:1px solid #ddd;border-radius:4px;outline:none;box-sizing:border-box;';

        const batchBtn = document.createElement('button');
        batchBtn.textContent = '批量移除';
        batchBtn.style.cssText = 'padding:6px 12px;font-size:12px;color:#fff;background:#d22222;border:none;border-radius:4px;cursor:pointer;white-space:nowrap;flex-shrink:0;';
        batchBtn.onclick = () => {
            const val = batchInput.value.trim();
            if (!val) return;
            const removeItems = val.split(/[,，]/).map(s => s.trim()).filter(Boolean);
            if (removeItems.length === 0) return;
            removeItems.forEach(target => {
                removeFromBlacklist(target);
                restoreUserComments(target);
            });
            batchInput.value = '';
            renderList();
        };

        inputRow.appendChild(batchInput);
        inputRow.appendChild(batchBtn);

        const closeCardBtn = document.createElement('button');
        closeCardBtn.textContent = '关闭';
        closeCardBtn.style.cssText = 'width:100%;padding:7px;font-size:12px;color:#666;background:#fff;border:1px solid #ddd;border-radius:4px;cursor:pointer;';
        closeCardBtn.onclick = () => mask.remove();

        footer.appendChild(inputRow);
        footer.appendChild(closeCardBtn);

        card.appendChild(header);
        card.appendChild(listContainer);
        card.appendChild(footer);
        mask.appendChild(card);

        mask.onclick = (e) => {
            if (e.target === mask) mask.remove();
        };

        document.body.appendChild(mask);
    }

    // ==================== 关键词管理弹窗 ====================
    function openKeywordModal() {
        const existing = document.getElementById('ithome-keyword-modal-mask');
        if (existing) existing.remove();

        const mask = document.createElement('div');
        mask.id = 'ithome-keyword-modal-mask';
        mask.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.55);z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;';

        const card = document.createElement('div');
        card.style.cssText = 'background:#fff;border-radius:10px;width:100%;max-width:380px;max-height:80vh;display:flex;flex-direction:column;box-shadow:0 8px 24px rgba(0,0,0,0.25);overflow:hidden;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';

        const header = document.createElement('div');
        header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid #eee;';
        const title = document.createElement('div');
        title.style.cssText = 'font-size:15px;font-weight:600;color:#333;display:flex;align-items:center;gap:6px;';
        const titleText = document.createElement('span');
        const keywordHelpBtn = document.createElement('button');
        keywordHelpBtn.type = 'button';
        keywordHelpBtn.textContent = '?';
        keywordHelpBtn.title = '查看屏蔽规则说明';
        keywordHelpBtn.style.cssText = 'width:16px;height:16px;padding:0;border:1px solid #aaa;border-radius:50%;background:#fff;color:#777;font-size:11px;line-height:14px;text-align:center;cursor:pointer;flex:none;';
        keywordHelpBtn.onclick = (e) => {
            e.stopPropagation();
            alert('每条规则可以包含一个或多个关键词，多个关键词用空格分隔。标题同时包含该规则中的所有关键词时才会屏蔽；多条规则之间满足任意一条即可屏蔽。');
        };
        const closeBtn = document.createElement('div');
        closeBtn.style.cssText = 'font-size:20px;color:#999;cursor:pointer;line-height:1;padding:0 4px;user-select:none;';
        closeBtn.innerHTML = '&times;';
        closeBtn.onclick = () => mask.remove();
        header.appendChild(title);
        header.appendChild(closeBtn);

        const listContainer = document.createElement('div');
        listContainer.style.cssText = 'flex:1;overflow-y:auto;padding:8px 16px;max-height:48vh;-webkit-overflow-scrolling:touch;';

        function renderList() {
            const keywords = getKeywords();
            titleText.textContent = `屏蔽关键词 (${keywords.length})`;
            listContainer.replaceChildren();

            if (keywords.length === 0) {
                const empty = document.createElement('div');
                empty.style.cssText = 'text-align:center;color:#999;font-size:13px;padding:30px 0;';
                empty.textContent = '暂无屏蔽关键词';
                listContainer.appendChild(empty);
                return;
            }

            keywords.forEach(keyword => {
                const row = document.createElement('div');
                row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f2f2f2;gap:8px;';

                const keywordText = document.createElement('div');
                keywordText.style.cssText = 'font-size:13px;font-weight:500;color:#333;overflow:hidden;text-overflow:ellipsis;';
                keywordText.textContent = keyword;

                const delBtn = document.createElement('button');
                delBtn.style.cssText = 'padding:3px 10px;font-size:11px;color:#d22222;background:#fff;border:1px solid #d22222;border-radius:4px;cursor:pointer;flex-shrink:0;';
                delBtn.textContent = '移除';
                delBtn.onclick = () => {
                    saveKeywords(getKeywords().filter(item => item !== keyword));
                    renderList();
                };

                row.appendChild(keywordText);
                row.appendChild(delBtn);
                listContainer.appendChild(row);
            });
        }
        title.appendChild(titleText);
        title.appendChild(keywordHelpBtn);
        renderList();

        const footer = document.createElement('div');
        footer.style.cssText = 'padding:12px 16px;border-top:1px solid #eee;background:#fafafa;display:flex;flex-direction:column;gap:8px;';

        const inputRow = document.createElement('div');
        inputRow.style.cssText = 'display:flex;gap:6px;align-items:center;';
        const keywordInput = document.createElement('input');
        keywordInput.type = 'text';
        keywordInput.placeholder = '支持匹配标题单个或多个关键词，多个关键词用空格分开';
        keywordInput.style.cssText = 'flex:1;min-width:0;padding:6px 8px;font-size:12px;border:1px solid #ddd;border-radius:4px;outline:none;box-sizing:border-box;';

        const addBtn = document.createElement('button');
        addBtn.textContent = '添加';
        addBtn.style.cssText = 'padding:6px 12px;font-size:12px;color:#fff;background:#4a90d9;border:none;border-radius:4px;cursor:pointer;white-space:nowrap;flex-shrink:0;';
        addBtn.onclick = () => {
            const keyword = keywordInput.value.trim().replace(/[\s\u3000]+/g, ' ');
            if (!keyword) return;
            const keywords = getKeywords();
            if (keywords.includes(keyword)) {
                alert('该关键词已存在');
                return;
            }
            keywords.push(keyword);
            saveKeywords(keywords);
            keywordInput.value = '';
            renderList();
        };
        keywordInput.onkeydown = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                addBtn.click();
            }
        };
        inputRow.appendChild(keywordInput);
        inputRow.appendChild(addBtn);

        const closeCardBtn = document.createElement('button');
        closeCardBtn.textContent = '关闭';
        closeCardBtn.style.cssText = 'width:100%;padding:7px;font-size:12px;color:#666;background:#fff;border:1px solid #ddd;border-radius:4px;cursor:pointer;';
        closeCardBtn.onclick = () => mask.remove();

        footer.appendChild(inputRow);
        footer.appendChild(closeCardBtn);
        card.appendChild(header);
        card.appendChild(listContainer);
        card.appendChild(footer);
        mask.appendChild(card);
        mask.onclick = (e) => {
            if (e.target === mask) mask.remove();
        };
        document.body.appendChild(mask);
    }

    // ==================== 黑名单管理面板 ====================
    function createBlacklistPanel() {
        if (document.getElementById('blacklist-panel')) return;

        const panel = document.createElement('div');
        panel.id = 'blacklist-panel';
        panel.style.cssText = 'position:fixed;bottom:60px;right:10px;z-index:99999;display:flex;flex-direction:column;gap:4px;';

        // 管理按钮
        const mgrBtn = document.createElement('div');
        mgrBtn.id = 'blacklist-mgr-btn';
        mgrBtn.style.cssText = 'width:40px;height:40px;border-radius:50%;background:#d22222;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.3);user-select:none;';
        mgrBtn.textContent = '黑名单';

        // 操作菜单（默认隐藏）
        const menu = document.createElement('div');
        menu.id = 'blacklist-menu';
        menu.style.cssText = 'display:none;flex-direction:column;gap:4px;padding:8px;background:#fff;border-radius:8px;box-shadow:0 2px 12px rgba(0,0,0,0.2);';

        const listCount = document.createElement('div');
        listCount.style.cssText = 'font-size:12px;color:#666;text-align:center;padding:2px 0;';
        listCount.textContent = `黑名单: ${getBlacklist().length} 人`;

        const exportBtn = document.createElement('div');
        exportBtn.style.cssText = 'padding:6px 12px;font-size:12px;color:#333;background:#f5f5f5;border-radius:4px;cursor:pointer;text-align:center;';
        exportBtn.textContent = '导出黑名单';
        exportBtn.onclick = (e) => { e.stopPropagation(); exportBlacklist(); };

        const importBtn = document.createElement('div');
        importBtn.style.cssText = 'padding:6px 12px;font-size:12px;color:#333;background:#f5f5f5;border-radius:4px;cursor:pointer;text-align:center;';
        importBtn.textContent = '导入黑名单';
        importBtn.onclick = (e) => { e.stopPropagation(); importBlacklist(); };

        const viewBtn = document.createElement('div');
        viewBtn.style.cssText = 'padding:6px 12px;font-size:12px;color:#333;background:#f5f5f5;border-radius:4px;cursor:pointer;text-align:center;';
        viewBtn.textContent = '查看黑名单';
        viewBtn.onclick = (e) => {
            e.stopPropagation();
            openBlacklistModal();
        };

        menu.appendChild(listCount);
        menu.appendChild(viewBtn);
        menu.appendChild(exportBtn);
        menu.appendChild(importBtn);

        // ===== 分隔线 =====
        const sep = document.createElement('hr');
        sep.style.cssText = 'border:none;border-top:1px solid #eee;margin:4px 0;';
        menu.appendChild(sep);

        // ===== 关键词屏蔽配置 =====
        const keywordViewBtn = document.createElement('div');
        keywordViewBtn.style.cssText = 'padding:6px 12px;font-size:12px;color:#333;background:#f5f5f5;border-radius:4px;cursor:pointer;text-align:center;';
        keywordViewBtn.textContent = '查看屏蔽关键词';
        keywordViewBtn.onclick = (e) => {
            e.stopPropagation();
            openKeywordModal();
        };
        menu.appendChild(keywordViewBtn);

        // ===== 评论屏蔽配置 =====
        const sep2 = document.createElement('hr');
        sep2.style.cssText = 'border:none;border-top:1px solid #eee;margin:4px 0;';
        menu.appendChild(sep2);

        const voteLabel = document.createElement('div');
        voteLabel.style.cssText = 'display:flex;align-items:center;gap:5px;font-size:11px;color:#999;padding:2px 0;';
        const voteLabelText = document.createElement('span');
        voteLabelText.textContent = '评论屏蔽配置';
        const voteHelpBtn = document.createElement('button');
        voteHelpBtn.type = 'button';
        voteHelpBtn.textContent = '?';
        voteHelpBtn.title = '查看指标说明';
        voteHelpBtn.style.cssText = 'width:16px;height:16px;padding:0;border:1px solid #aaa;border-radius:50%;background:#fff;color:#777;font-size:11px;line-height:14px;text-align:center;cursor:pointer;';
        voteHelpBtn.onclick = (e) => {
            e.stopPropagation();
            alert('只有当互动数和反对比例同时符合才会屏蔽\n互动数：赞成和反对的总数\n反对比例：反对数 ÷ 互动数 × 100%');
        };
        voteLabel.appendChild(voteLabelText);
        voteLabel.appendChild(voteHelpBtn);
        menu.appendChild(voteLabel);

        // 最小互动数
        const minRow = document.createElement('div');
        minRow.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:11px;color:#333;padding:2px 0;';
        const minLabel = document.createElement('span');
        minLabel.textContent = '互动数≥';
        const minInput = document.createElement('input');
        minInput.type = 'number';
        minInput.min = '1';
        minInput.style.cssText = 'width:50px;font-size:11px;padding:2px 4px;border:1px solid #ddd;border-radius:3px;';
        minInput.value = getMinInteraction();
        minRow.appendChild(minLabel);
        minRow.appendChild(minInput);
        menu.appendChild(minRow);

        // 反对比例阈值
        const ratioRow = document.createElement('div');
        ratioRow.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:11px;color:#333;padding:2px 0;';
        const ratioLabel = document.createElement('span');
        ratioLabel.textContent = '反对比例≥';
        const ratioInput = document.createElement('input');
        ratioInput.type = 'number';
        ratioInput.min = '0';
        ratioInput.max = '100';
        ratioInput.step = '0.5';
        ratioInput.style.cssText = 'width:50px;font-size:11px;padding:2px 4px;border:1px solid #ddd;border-radius:3px;';
        ratioInput.value = getDownvoteRatio();
        const ratioHint = document.createElement('span');
        ratioHint.textContent = '% 时屏蔽';
        ratioRow.appendChild(ratioLabel);
        ratioRow.appendChild(ratioInput);
        ratioRow.appendChild(ratioHint);
        menu.appendChild(ratioRow);

        const autoSaveHint = document.createElement('div');
        autoSaveHint.style.cssText = 'font-size:10px;color:#999;padding:1px 0;';
        autoSaveHint.textContent = '修改后自动保存';
        menu.appendChild(autoSaveHint);

        const defaultUserSep = document.createElement('hr');
        defaultUserSep.style.cssText = 'border:none;border-top:1px solid #eee;margin:4px 0;';
        menu.appendChild(defaultUserSep);

        const defaultUserSectionTitle = document.createElement('div');
        defaultUserSectionTitle.style.cssText = 'font-size:11px;color:#999;padding:2px 0;';
        defaultUserSectionTitle.textContent = '其它屏蔽';
        menu.appendChild(defaultUserSectionTitle);

        const defaultUserRow = document.createElement('div');
        defaultUserRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;color:#333;padding:3px 0;';
        const defaultUserLabel = document.createElement('span');
        defaultUserLabel.textContent = '屏蔽默认用户名评论';
        const defaultUserToggle = document.createElement('button');
        defaultUserToggle.type = 'button';
        defaultUserToggle.setAttribute('role', 'switch');
        defaultUserToggle.style.cssText = 'position:relative;width:36px;height:20px;padding:0;border:0;border-radius:10px;cursor:pointer;flex:none;transition:background 0.2s;background:#34c759;';
        const defaultUserKnob = document.createElement('span');
        defaultUserKnob.style.cssText = 'position:absolute;top:2px;left:18px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,0.25);transition:left 0.2s;';
        defaultUserToggle.appendChild(defaultUserKnob);
        function updateDefaultUserToggle() {
            const enabled = shouldBlockDefaultUsers();
            defaultUserToggle.setAttribute('aria-checked', String(enabled));
            defaultUserToggle.setAttribute('aria-label', '屏蔽默认用户名评论');
            defaultUserToggle.style.background = enabled ? '#34c759' : '#c7c7cc';
            defaultUserKnob.style.left = enabled ? '18px' : '2px';
        }
        updateDefaultUserToggle();
        defaultUserToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            const enabled = !shouldBlockDefaultUsers();
            localStorage.setItem(STORAGE_BLOCK_DEFAULT_USERS, String(enabled));
            updateDefaultUserToggle();
            if (enabled) applyBlacklistToComments(document.body);
        });
        defaultUserRow.appendChild(defaultUserLabel);
        defaultUserRow.appendChild(defaultUserToggle);
        menu.appendChild(defaultUserRow);

        const adArticleRow = document.createElement('div');
        adArticleRow.style.cssText = defaultUserRow.style.cssText;
        const adArticleLabel = document.createElement('span');
        adArticleLabel.textContent = '屏蔽广告文章';
        const adArticleToggle = defaultUserToggle.cloneNode(true);
        const adArticleKnob = adArticleToggle.firstElementChild;
        function updateAdArticleToggle() {
            const enabled = shouldBlockAdArticles();
            adArticleToggle.setAttribute('aria-checked', String(enabled));
            adArticleToggle.setAttribute('aria-label', '屏蔽广告文章');
            adArticleToggle.style.background = enabled ? '#34c759' : '#c7c7cc';
            adArticleKnob.style.left = enabled ? '18px' : '2px';
        }
        updateAdArticleToggle();
        adArticleToggle.addEventListener('click', e => {
            e.stopPropagation();
            const enabled = !shouldBlockAdArticles();
            localStorage.setItem(STORAGE_BLOCK_AD_ARTICLES, String(enabled));
            updateAdArticleToggle();
            if (enabled) blockAdArticles(document);
            else document.querySelectorAll('.placeholder, .news-item').forEach(card => { if (card.querySelector('.tip.tip-gray')?.textContent.trim() === '广告') card.style.display = ''; });
        });
        adArticleRow.append(adArticleLabel, adArticleToggle);
        menu.appendChild(adArticleRow);

        minInput.addEventListener('input', () => {
            const minVal = parseInt(minInput.value, 10);
            if (!isNaN(minVal) && minVal >= 1) saveMinInteraction(minVal);
        });
        minInput.addEventListener('change', () => {
            const minVal = parseInt(minInput.value, 10);
            if (isNaN(minVal) || minVal < 1) minInput.value = getMinInteraction();
        });
        ratioInput.addEventListener('input', () => {
            const ratioVal = parseFloat(ratioInput.value);
            if (!isNaN(ratioVal) && ratioVal >= 0 && ratioVal <= 100) saveDownvoteRatio(ratioVal);
        });
        ratioInput.addEventListener('change', () => {
            const ratioVal = parseFloat(ratioInput.value);
            if (isNaN(ratioVal) || ratioVal < 0 || ratioVal > 100) ratioInput.value = getDownvoteRatio();
        });

        let menuOpen = false;
        mgrBtn.onclick = () => {
            menuOpen = !menuOpen;
            menu.style.display = menuOpen ? 'flex' : 'none';
            listCount.textContent = `黑名单: ${getBlacklist().length} 人`;
        };

        // 点击其他区域关闭菜单
        document.addEventListener('click', (e) => {
            if (!panel.contains(e.target) && menuOpen) {
                menuOpen = false;
                menu.style.display = 'none';
            }
        });

        panel.appendChild(menu);
        panel.appendChild(mgrBtn);
        document.body.appendChild(panel);
    }

    // ==================== 动态监听 ====================
    function observeDOM() {
        const observer = new MutationObserver(mutations => {
                let commentsMayHaveChanged = false;
                let bannersMayHaveChanged = false;
                mutations.forEach(m => {
                    if (m.type === 'childList') commentsMayHaveChanged = true;
                    if (m.type === 'attributes' && m.attributeName === 'data-swiper-slide-index') {
                        bannersMayHaveChanged = true;
                    }
                m.addedNodes.forEach(node => {
                    if (node.nodeType !== 1) return;

                    // 新闻列表
                    if (node.classList?.contains('placeholder')) {
                        const t = node.querySelector('.plc-title');
                        if (t) blockList(t);
                    }
                    blockAdArticles(node);
                    node.querySelectorAll?.('.plc-title').forEach(blockList);
                    if (node.matches?.('.banner-swiper-container') ||
                        node.closest?.('.banner-swiper-container') ||
                        node.querySelector?.('.banner-swiper-container, .slide-title')) {
                        bannersMayHaveChanged = true;
                    }

                    // 横幅关闭按钮
                    if (node.querySelector?.('.open-app-banner .close-btn')) {
                        autoCloseBanner();
                    }

                    // 右下角打开APP按钮
                    if (node.querySelector?.('.fixed-btn .open-app-a')) {
                        hideOpenAppIcon();
                    }

                    // 红包 iframe
                    if (node.tagName === 'IFRAME' && node.src.includes('hongbao')) {
                        blockHongbaoIframe();
                    }
                    node.querySelectorAll?.('iframe[src*="hongbao"]').forEach(() => blockHongbaoIframe());

                    // ===== 评论区动态加载检测 =====
                    // 如果新增节点包含评论相关结构，扫描评论
                    if (node.classList?.contains('comment-item') ||
                        node.classList?.contains('comment-section') ||
                        node.classList?.contains('review-footer') ||
                        node.classList?.contains('post-img-list') ||
                        node.querySelector?.('.comment-item') ||
                        node.querySelector?.('.comment-vote') ||
                        node.querySelector?.('.review-footer') ||
                        node.querySelector?.('.user-name') ||
                        node.querySelector?.('.post-img-list') ||
                        node.querySelector?.('.img-placeholder') ||
                        node.tagName === 'LI') {
                        scanComments(node);
                        applyBlacklistToComments(node);
                        renderCommentImages(node);
                    }
                });

                // IT之家 can replace vote-count text nodes without adding a
                // comment element. Re-scan after any content change so those
                // late-updated counts are evaluated too.
                if (commentsMayHaveChanged) scanComments(document.body);

                hideOpenAppIcon();
                blockHongbaoIframe();
                if (bannersMayHaveChanged) blockAllBanners();

                // 投票数字可能通过文本替换或属性变化更新，从变更节点重新找到投票区域。
                if (m.type === 'attributes' || m.type === 'characterData' || m.type === 'childList') {
                    const changedElement = m.target.nodeType === 1 ? m.target : m.target.parentElement;
                    const voteContainer = changedElement?.closest(VOTE_CONTAINER_SELECTOR);
                    if (voteContainer) processCommentVotes(voteContainer);
                }
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            characterData: true,
            attributeFilter: ['style', 'class', 'data-swiper-slide-index']
        });
    }

    // ==================== 初始化 ====================
    function init() {
        console.log('[屏蔽] 脚本启动');
        document.querySelectorAll('.plc-title').forEach(blockList);
        blockAdArticles(document);
        blockAllBanners();
        autoCloseBanner();
        hideOpenAppIcon();
        blockHongbaoIframe();
        scanComments(document.body); // 初始化时扫描已有评论
        applyBlacklistToComments(document.body); // 初始化时扫描黑名单用户
        renderCommentImages(document.body); // 初始化时显示评论图片
        createBlacklistPanel(); // 创建黑名单管理面板
        observeDOM();

        setTimeout(() => {
            blockAllBanners();
            hideOpenAppIcon();
            blockHongbaoIframe();
            scanComments(document.body); // 延迟再次扫描评论（应对懒加载）
            applyBlacklistToComments(document.body);
            renderCommentImages(document.body);
        }, 1000);

        // 评论区通常是滚动加载，额外添加滚动监听
        let scrollTimer;
        window.addEventListener('scroll', () => {
            clearTimeout(scrollTimer);
            scrollTimer = setTimeout(() => {
                scanComments(document.body);
                applyBlacklistToComments(document.body);
                renderCommentImages(document.body);
            }, 300);
        }, { passive: true });
    }

    if (document.readyState === 'complete') {
        init();
    } else {
        window.addEventListener('load', init, { once: true });
    }
})();
