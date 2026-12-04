/**
 * ©2018 Thanh Tran
 *
 * Initially based on the collapsible tree example: https://bl.ocks.org/d3noob/43a860bc0024792f8803bba8ca0d5ecd
 */
$(() => {
	let width = window.innerWidth;
	let height = window.innerHeight;
	const duration = 750;
	const boxW = 150;
	const boxH = 30;
	const spouseSpace = 50;
	const openDepth = 2;

	let data = {
		name: 'Top Level',
	};
	let root;
	let selected = null;
	let focusSpouse = false;
	let focusBranch = isPhone();
	let activeTag = null;
	let motion = 0;
	let i = 0;

	const linkColors = d3
		.scaleLinear()
		.domain([1, 4, 8])
		.range(['#00441b', '#29851f', '#7ea31e']);

	const svgRoot = d3
		.select('#tree')
		.append('svg')
		.attr('width', width)
		.attr('height', height);

	const rectBg = svgRoot
		.append('rect')
		.attr('width', width)
		.attr('height', height)
		.classed('chart-bg', true);

	const treeGroup = svgRoot.append('g').attr('class', 'tree-container');

	const zoom = d3
		.zoom()
		.scaleExtent([0.05, 4])
		.on('zoom', () => {
			treeGroup.attr('transform', d3.event.transform);
			placeToggles(d3.event.transform.k);
			hideTooltip();
		});

	rectBg.call(zoom).call(zoom.transform, d3.zoomIdentity.translate(90, height / 2).scale(1));

	const treemap = d3
		.tree()
		.size([height, width])
		.nodeSize([boxH, boxW])
		.separation((a, b) => {
			if (b.data.spouse) {
				if (a.data.spouse) {
					return 3.5;
				}
				return 2.5;
			}
			if (a.data.spouse) {
				return 2.5;
			}
			if (a.parent === b.parent) {
				return 1.2;
			}
			return 2;
		});

	$.get('data/greek-gods.yml').done(dataStr => {
		data = jsyaml.load(dataStr);
		attachWives(data);
		root = d3.hierarchy(data, d => d.children);
		root.x0 = height / 2;
		root.y0 = 0;
		collapseToGeneration(root, openDepth);
		update(root);
		motion = duration;
		if (isPhone()) {
			selectNode(root, { center: false });
		} else {
			fitTree();
		}
	});

	window.addEventListener('resize', () => {
		width = window.innerWidth;
		height = window.innerHeight;
		svgRoot.attr('width', width).attr('height', height);
		rectBg.attr('width', width).attr('height', height);
		if (isPhone() && root && !selected) {
			selectNode(root, { center: false });
		} else if (selected) {
			renderPeople(selected);
		}
	});

	document.getElementById('zoom-in').addEventListener('click', () => {
		zoomBy(1.25);
	});
	document.getElementById('zoom-out').addEventListener('click', () => {
		zoomBy(0.8);
	});
	document.getElementById('fit').addEventListener('click', () => {
		if (root) {
			fitTree();
		}
	});
	document.getElementById('reset-view').addEventListener('click', resetView);
	document.getElementById('expand-branch').addEventListener('click', () => {
		const target = selected || root;
		if (!target) {
			return;
		}
		expandFully(target);
		update(target);
	});
	document.getElementById('collapse-branch').addEventListener('click', () => {
		const target = selected || root;
		if (!target || !target.children) {
			return;
		}
		target._children = target.children;
		target.children = null;
		target._children.forEach(collapseFully);
		update(target);
	});
	document.getElementById('expand-all').addEventListener('click', () => {
		if (!root) {
			return;
		}
		expandFully(root);
		update(selected || root);
	});
	document.getElementById('collapse-all').addEventListener('click', () => {
		if (!root) {
			return;
		}
		collapseToGeneration(root, openDepth);
		update(root);
		selectNode(root, { center: false });
		document.getElementById('detail').hidden = true;
		fitTree();
	});
	document.getElementById('focus-branch').addEventListener('click', () => {
		focusBranch = !focusBranch;
		paintFocusButton();
	});
	paintFocusButton();
	document.getElementById('detail-close').addEventListener('click', () => {
		document.getElementById('detail').hidden = true;
	});
	document.getElementById('show-chart').addEventListener('click', () => {
		const showing = document.body.classList.toggle('show-chart');
		document.getElementById('show-chart').textContent = showing ? 'List' : 'Chart';
		if (!showing || !root) {
			return;
		}
		width = window.innerWidth;
		height = window.innerHeight;
		svgRoot.attr('width', width).attr('height', height);
		rectBg.attr('width', width).attr('height', height);
		if (selected) {
			centerNode(selected);
		} else {
			fitTree();
		}
	});

	const searchInput = document.getElementById('search');
	const searchResults = document.getElementById('search-results');
	searchInput.addEventListener('input', () => {
		renderSearch(searchInput.value);
	});
	searchInput.addEventListener('keydown', event => {
		if (event.key === 'Escape') {
			searchResults.hidden = true;
			return;
		}
		if (event.key === 'Enter') {
			const first = searchResults.querySelector('button');
			if (first) {
				event.preventDefault();
				first.click();
			}
		}
	});
	document.addEventListener('click', event => {
		if (!document.querySelector('.search').contains(event.target)) {
			searchResults.hidden = true;
		}
	});
	document.addEventListener('keydown', event => {
		const typing = event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA');
		if (event.key === 'Escape') {
			hideTooltip();
			searchResults.hidden = true;
			document.getElementById('detail').hidden = true;
			return;
		}
		if (typing || !root) {
			return;
		}
		if (!selected) {
			if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
				event.preventDefault();
				selectNode(root);
			}
			return;
		}
		if (event.key === 'Enter' && event.target.tagName !== 'BUTTON') {
			event.preventDefault();
			toggleNode(selected);
			return;
		}
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			if (selected.parent) {
				selectNode(selected.parent);
			}
			return;
		}
		if (event.key === 'ArrowRight') {
			event.preventDefault();
			openFirstChild(selected);
			return;
		}
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			if (!focusSpouse && selected.data.spouse) {
				focusSpouse = true;
				paintSelection();
				renderDetail(selected);
				return;
			}
			moveSibling(1);
			return;
		}
		if (event.key === 'ArrowUp') {
			event.preventDefault();
			if (focusSpouse) {
				focusSpouse = false;
				paintSelection();
				renderDetail(selected);
				return;
			}
			moveSibling(-1);
		}
	});

	function tagsOf(record) {
		if (!record || record.tags == null || typeof record !== 'object') {
			return [];
		}
		const raw = Array.isArray(record.tags) ? record.tags : [record.tags];
		return raw.map(tag => String(tag).trim()).filter(tag => tag);
	}

	function tagColor(tag) {
		const key = String(tag).toLowerCase();
		if (key === 'deceased') {
			return '#5c5c5c';
		}
		if (key === 'abroad') {
			return '#1d6fbf';
		}
		if (key === 'priest') {
			return '#b45309';
		}
		return '#6b7280';
	}

	function nodeHasTag(node, tag) {
		const want = String(tag).toLowerCase();
		const own = tagsOf(node.data).some(item => item.toLowerCase() === want);
		const spouse = tagsOf(node.data.spouse).some(item => item.toLowerCase() === want);
		return own || spouse;
	}

	function spouseName(spouse) {
		if (!spouse) {
			return '';
		}
		if (typeof spouse === 'string') {
			return spouse;
		}
		return spouse.name || '';
	}

	function boxClass(gender) {
		const value = String(gender || '').toLowerCase();
		if (value === 'female') {
			return 'box box--female';
		}
		if (value === 'male') {
			return 'box box--male';
		}
		return 'box';
	}

	function spouseBoxGender(d) {
		const spouse = d.data.spouse;
		if (spouse && typeof spouse === 'object' && spouse.gender) {
			return spouse.gender;
		}
		const value = String(d.data.gender || '').toLowerCase();
		if (value === 'female') {
			return 'male';
		}
		if (value === 'male') {
			return 'female';
		}
		return '';
	}

	function bioText(raw) {
		if (!raw) {
			return '';
		}
		return String(raw).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim();
	}

	function isReserved(key) {
		return key === 'name' ||
			key === 'children' ||
			key === 'gender' ||
			key === 'spouse' ||
			key === 'श्रीमती' ||
			key === 'bio' ||
			key === 'boxW' ||
			key === 'tags' ||
			key === 'image' ||
			key === 'english-name';
	}

	function formatExtra(value) {
		if (value == null || value === '') {
			return '';
		}
		const kind = typeof value;
		if (kind === 'string' || kind === 'number' || kind === 'boolean') {
			return String(value);
		}
		if (Array.isArray(value) && value.every(item => item == null || typeof item !== 'object')) {
			return value.map(item => String(item)).join(', ');
		}
		return '';
	}

	function collectPeople(node, list) {
		list.push(node);
		const kids = node.children || node._children || [];
		kids.forEach(child => {
			collectPeople(child, list);
		});
	}

	function collapseFully(node) {
		if (node.children) {
			node._children = node.children;
			node.children = null;
		}
		if (node._children) {
			node._children.forEach(collapseFully);
		}
	}

	function collapseToGeneration(node, lastOpenDepth) {
		const kids = node.children || node._children;
		if (!kids || !kids.length) {
			return;
		}
		if (node.depth >= lastOpenDepth) {
			node._children = kids;
			node.children = null;
			node._children.forEach(collapseFully);
			return;
		}
		node.children = kids;
		node._children = null;
		node.children.forEach(child => {
			collapseToGeneration(child, lastOpenDepth);
		});
	}

	function expandFully(node) {
		if (node._children) {
			node.children = node._children;
			node._children = null;
		}
		if (node.children) {
			node.children.forEach(expandFully);
		}
	}

	function reveal(node) {
		const chain = [];
		let parent = node.parent;
		while (parent) {
			chain.push(parent);
			parent = parent.parent;
		}
		chain.reverse().forEach(ancestor => {
			if (ancestor._children) {
				ancestor.children = ancestor._children;
				ancestor._children = null;
			}
		});
	}

	function ensureOrigin(node) {
		if (node.x0 != null && node.y0 != null) {
			return;
		}
		if (node.parent && node.parent.x != null) {
			node.x0 = node.parent.x;
			node.y0 = node.parent.y;
			return;
		}
		node.x0 = height / 2;
		node.y0 = 0;
	}

	function toggleChildren(d) {
		if (d.children) {
			d._children = d.children;
			d.children = null;
		} else if (d._children) {
			d.children = d._children;
			d._children = null;
		}
	}

	function toggleNode(d) {
		const opening = !d.children && !!d._children;
		toggleChildren(d);
		if (opening && focusBranch && d.parent) {
			(d.parent.children || []).forEach(sibling => {
				if (sibling !== d) {
					collapseFully(sibling);
				}
			});
		}
		update(d);
	}

	function paintFocusButton() {
		const button = document.getElementById('focus-branch');
		button.setAttribute('aria-pressed', focusBranch ? 'true' : 'false');
		button.textContent = focusBranch ? 'One branch: on' : 'One branch: off';
	}

	function toggleScale(k) {
		return Math.max(1, Math.min(2.5, 13 / (9 * k)));
	}

	function placeToggles(k) {
		const s = toggleScale(k);
		treeGroup.selectAll('g.toggle').attr('transform', d => {
			const half = (d.data.boxW || boxW) / 2;
			return `translate(${half + 8 + 9 * s},0) scale(${s})`;
		});
	}

	function isOnPath(d) {
		if (!selected) {
			return false;
		}
		let current = selected;
		while (current) {
			if (current === d) {
				return true;
			}
			current = current.parent;
		}
		return false;
	}

	function drawTagDots(selection, getTags) {
		selection.append('g').attr('class', 'tag-dots').each(function place(d) {
			const tags = getTags(d).slice(0, 5);
			const group = d3.select(this);
			const half = (d.data.boxW || boxW) / 2;
			tags.forEach((tag, index) => {
				group
					.append('circle')
					.attr('cx', -half + 8 + index * 8)
					.attr('cy', -boxH / 2 - 5)
					.attr('r', 3)
					.attr('fill', tagColor(tag));
			});
		});
	}

	function update(source) {
		hideTooltip();
		const treeData = treemap(root);
		const nodes = treeData.descendants();
		const links = treeData.descendants().slice(1);

		nodes.forEach(d => {
			d.y = d.depth * 250;
		});

		const node = treeGroup.selectAll('g.node').data(nodes, d => d.id || (d.id = ++i));

		const nodeEnter = node
			.enter()
			.insert('g', ':first-child')
			.attr('class', 'node')
			.attr('transform', () => `translate(${source.y0},${source.x0})`)
			.on('click', d => {
				if (d3.event.defaultPrevented) {
					return;
				}
				if (selected === d && !focusSpouse) {
					toggleNode(d);
					return;
				}
				selectNode(d);
			});

		const personBlock = nodeEnter
			.append('g')
			.attr('class', 'person-block')
			.attr('transform', d => (d.data.spouse ? `translate(0, ${-spouseSpace / 2})` : 'translate(0, 0)'));

		personBlock
			.append('rect')
			.attr('x', d => (d.data.boxW ? -d.data.boxW / 2 : -boxW / 2))
			.attr('y', -boxH * 0.5)
			.attr('width', d => d.data.boxW || boxW)
			.attr('height', boxH)
			.attr('class', d => boxClass(d.data.gender));

		personBlock
			.append('text')
			.classed('node-name', true)
			.attr('dy', '.35em')
			.attr('text-anchor', 'middle')
			.text(d => d.data.name);

		personBlock
			.on('mouseenter', function onEnter(d) {
				const text = bioText(d.data.bio);
				if (!text) {
					return;
				}
				showTooltip(text, this.querySelector('rect') || this);
			})
			.on('mouseleave', hideTooltip);

		drawTagDots(personBlock, d => tagsOf(d.data));

		const nodeHasSpouse = nodeEnter.filter(d => !!d.data.spouse);

		nodeHasSpouse
			.insert('line', ':first-child')
			.attr('class', 'link')
			.attr('stroke', d => linkColors(d.depth))
			.attr('x1', 0)
			.attr('y1', -spouseSpace / 2)
			.attr('x2', 0)
			.attr('y2', spouseSpace / 2);

		const spouseBlock = nodeHasSpouse
			.append('g')
			.attr('class', 'spouse-block')
			.attr('transform', `translate(0, ${spouseSpace / 2})`);

		spouseBlock
			.append('rect')
			.attr('x', d => (d.data.boxW ? -d.data.boxW / 2 : -boxW / 2))
			.attr('y', -boxH * 0.5)
			.attr('width', d => d.data.boxW || boxW)
			.attr('height', boxH)
			.attr('class', d => boxClass(spouseBoxGender(d)));

		spouseBlock
			.append('text')
			.classed('spouse-name', true)
			.attr('dy', '0.35em')
			.attr('text-anchor', 'middle')
			.attr('style', d => {
				const name = spouseName(d.data.spouse);
				if (name.indexOf('&') !== -1) {
					return 'font-size: 10px';
				}
			})
			.text(d => `⚭${spouseName(d.data.spouse)}`);

		spouseBlock
			.on('mouseenter', function onSpouseEnter(d) {
				const spouse = d.data.spouse;
				const text = bioText(spouse && typeof spouse === 'object' ? spouse.bio : '');
				if (!text) {
					return;
				}
				showTooltip(text, this.querySelector('rect') || this);
			})
			.on('mouseleave', hideTooltip);

		drawTagDots(spouseBlock, d => tagsOf(d.data.spouse));

		const toggleEnter = nodeEnter
			.filter(d => (d.children && d.children.length) || (d._children && d._children.length))
			.append('g')
			.attr('class', 'toggle')
			.on('click', d => {
				d3.event.stopPropagation();
				if (d3.event.defaultPrevented) {
					return;
				}
				toggleNode(d);
			});

		toggleEnter.append('circle').attr('class', 'toggle-hit').attr('r', 16);
		toggleEnter.append('circle').attr('class', 'toggle-dot').attr('r', 9);
		toggleEnter
			.append('text')
			.attr('class', 'toggle-glyph')
			.attr('dy', '0.35em')
			.attr('text-anchor', 'middle');
		toggleEnter
			.append('text')
			.attr('class', 'toggle-count')
			.attr('y', 23)
			.attr('text-anchor', 'middle');

		const nodeUpdate = nodeEnter.merge(node);

		nodeUpdate
			.classed('node--has-children', d => !!d._children)
			.classed('node--dimmed', d => !!(activeTag && !nodeHasTag(d, activeTag)))
			.classed('node--on-path', isOnPath)
			.classed('node--selected', d => d === selected)
			.classed('node--spouse-focus', d => d === selected && focusSpouse);

		nodeUpdate
			.transition()
			.duration(motion)
			.attr('transform', d => `translate(${d.y},${d.x})`);

		const toggles = nodeUpdate.select('g.toggle');
		toggles.classed('toggle--open', d => !!d.children);
		toggles.select('text.toggle-glyph').text(d => (d.children ? '−' : '+'));
		toggles.select('text.toggle-count').text(d => (d.children ? '' : String((d._children || []).length)));
		placeToggles(d3.zoomTransform(rectBg.node()).k);

		const nodeExit = node
			.exit()
			.transition()
			.duration(motion)
			.attr('transform', () => `translate(${source.y},${source.x})`)
			.remove();

		nodeExit.selectAll('text').style('fill-opacity', 0);

		const connector = elbow;
		const link = treeGroup.selectAll('path.link').data(links, d => d.id);

		const linkEnter = link
			.enter()
			.insert('path', 'g')
			.attr('class', 'link')
			.attr('stroke', d => linkColors(d.depth))
			.attr('d', () => {
				const origin = { x: source.x0, y: source.y0 };
				return connector(origin, origin);
			});

		const linkUpdate = linkEnter.merge(link);

		linkUpdate
			.classed('link--ancestor', d => isOnPath(d))
			.classed('link--dimmed', d => !!(activeTag && !nodeHasTag(d, activeTag)));

		linkUpdate
			.transition()
			.duration(motion)
			.attr('d', d => {
				if (d.data.spouse) {
					return connector({ y: d.y, x: d.x - spouseSpace / 2 }, d.parent);
				}
				return connector(d, d.parent);
			});

		link
			.exit()
			.transition()
			.duration(motion)
			.attr('d', () => {
				const origin = { x: source.x, y: source.y };
				return connector(origin, origin);
			})
			.remove();

		nodes.forEach(d => {
			d.x0 = d.x;
			d.y0 = d.y;
		});

		renderLegend();
	}

	function elbow(s, d) {
		const hy = (s.y - d.y) / 2;
		return `M${d.y},${d.x} H${d.y + hy} V${s.x} H${s.y}`;
	}

	function selectNode(node, options) {
		const opts = options || {};
		focusSpouse = !!opts.spouse && !!node.data.spouse;
		reveal(node);
		ensureOrigin(node);
		selected = node;
		update(node);
		renderBreadcrumb(node);
		renderDetail(node);
		renderPeople(node);
		if (opts.center !== false && !isPhone()) {
			centerNode(node);
		}
		if (isPhone()) {
			window.scrollTo(0, 0);
		}
	}

	function paintSelection() {
		treeGroup.selectAll('g.node')
			.classed('node--on-path', isOnPath)
			.classed('node--selected', d => d === selected)
			.classed('node--spouse-focus', d => d === selected && focusSpouse);
		treeGroup.selectAll('path.link').classed('link--ancestor', d => isOnPath(d));
	}

	function centerNode(node) {
		const transform = d3.zoomTransform(rectBg.node());
		const k = transform.k;
		const x = width / 2 - node.y * k;
		const y = height / 2 - node.x * k;
		rectBg.transition().duration(motion || 400).call(
			zoom.transform,
			d3.zoomIdentity.translate(x, y).scale(k)
		);
	}

	function fitTree() {
		const nodes = root.descendants();
		if (!nodes.length) {
			return;
		}
		let minX = Infinity;
		let maxX = -Infinity;
		let minY = Infinity;
		let maxY = -Infinity;
		nodes.forEach(node => {
			const halfW = (node.data.boxW || boxW) / 2;
			const top = node.data.spouse ? node.x - spouseSpace / 2 - boxH / 2 : node.x - boxH / 2;
			const bottom = node.data.spouse ? node.x + spouseSpace / 2 + boxH / 2 : node.x + boxH / 2;
			minX = Math.min(minX, top);
			maxX = Math.max(maxX, bottom);
			minY = Math.min(minY, node.y - halfW);
			maxY = Math.max(maxY, node.y + halfW + 16);
		});
		const spanX = Math.max(1, maxY - minY);
		const spanY = Math.max(1, maxX - minX);
		const padX = 40;
		const padTop = 72;
		const padBottom = 48;
		const raw = Math.min((width - padX * 2) / spanX, (height - padTop - padBottom) / spanY);
		const k = Math.max(0.05, Math.min(1.5, raw));
		const x = width / 2 - ((minY + maxY) / 2) * k;
		const y = padTop + (height - padTop - padBottom) / 2 - ((minX + maxX) / 2) * k;
		rectBg.transition().duration(500).call(zoom.transform, d3.zoomIdentity.translate(x, y).scale(k));
	}

	function zoomBy(factor) {
		const transform = d3.zoomTransform(rectBg.node());
		const k = Math.max(0.05, Math.min(4, transform.k * factor));
		const cx = width / 2;
		const cy = height / 2;
		const x = cx - ((cx - transform.x) / transform.k) * k;
		const y = cy - ((cy - transform.y) / transform.k) * k;
		rectBg.transition().duration(250).call(zoom.transform, d3.zoomIdentity.translate(x, y).scale(k));
	}

	function resetView() {
		rectBg.transition().duration(500).call(
			zoom.transform,
			d3.zoomIdentity.translate(90, height / 2).scale(1)
		);
	}

	function moveSibling(step) {
		if (!selected || !selected.parent) {
			return;
		}
		const kids = selected.parent.children || [];
		const index = kids.indexOf(selected);
		const next = kids[index + step];
		if (next) {
			selectNode(next);
		}
	}

	function openFirstChild(node) {
		if (node._children) {
			node.children = node._children;
			node._children = null;
		}
		const child = node.children && node.children[0];
		if (child) {
			selectNode(child);
		}
	}

	function renderBreadcrumb(node) {
		const nav = document.getElementById('breadcrumb');
		const chain = [];
		let current = node;
		while (current) {
			chain.unshift(current);
			current = current.parent;
		}
		nav.innerHTML = '';
		chain.forEach((person, index) => {
			if (index) {
				nav.appendChild(document.createTextNode(' › '));
			}
			if (index === chain.length - 1) {
				const span = document.createElement('span');
				span.textContent = person.data.name || '';
				nav.appendChild(span);
			} else {
				const button = document.createElement('button');
				button.type = 'button';
				button.textContent = person.data.name || '';
				button.addEventListener('click', () => {
					selectNode(person);
				});
				nav.appendChild(button);
			}
		});
	}

	function renderSearch(raw) {
		const query = String(raw || '').trim().toLowerCase();
		searchResults.innerHTML = '';
		if (!query || !root) {
			searchResults.hidden = true;
			return;
		}
		const people = [];
		collectPeople(root, people);
		const hits = people.filter(person => {
			return textMatches(person.data.name, query) ||
				textMatches(person.data['english-name'], query) ||
				textMatches(spouseName(person.data.spouse), query);
		}).slice(0, 20);
		if (!hits.length) {
			searchResults.hidden = true;
			return;
		}
		hits.forEach(person => {
			const item = document.createElement('li');
			item.className = 'hit';
			const button = document.createElement('button');
			button.type = 'button';
			const title = document.createElement('span');
			title.className = 'hit-name';
			title.textContent = searchTitle(person, query);
			button.appendChild(title);
			const context = ancestorContext(person);
			if (context) {
				const note = document.createElement('span');
				note.className = 'hit-context';
				note.textContent = context;
				button.appendChild(note);
			}
			button.addEventListener('click', () => {
				searchResults.hidden = true;
				selectNode(person, { spouse: isSpouseMatch(person, query) });
			});
			item.appendChild(button);
			searchResults.appendChild(item);
		});
		searchResults.hidden = false;
	}

	function isSpouseMatch(person, query) {
		const personHit = textMatches(person.data.name, query) || textMatches(person.data['english-name'], query);
		return !personHit && textMatches(spouseName(person.data.spouse), query);
	}

	function textMatches(text, query) {
		const raw = String(text || '').toLowerCase();
		const q = String(query || '').trim().toLowerCase();
		if (!raw || !q) {
			return false;
		}
		if (raw.indexOf(q) !== -1) {
			return true;
		}
		const letters = q.replace(/[^a-z0-9]/g, '');
		if (letters.length < 2) {
			return false;
		}
		return romanMatches(romanize(raw), letters);
	}

	function romanize(input) {
		const consonants = {
			'क': 'k',
			'ख': 'k\u0002',
			'ग': 'g',
			'घ': 'g\u0002',
			'ङ': 'ng',
			'च': 'c\u0002',
			'छ': 'c\u0002\u0002',
			'ज': 'j',
			'झ': 'j\u0002',
			'ञ': 'n',
			'ट': 't',
			'ठ': 't\u0002',
			'ड': 'd',
			'ढ': 'd\u0002',
			'ण': 'n',
			'त': 't',
			'थ': 't\u0002',
			'द': 'd',
			'ध': 'd\u0002',
			'न': 'n',
			'प': 'p',
			'फ': 'p\u0002',
			'ब': 'b',
			'भ': 'b\u0002',
			'म': 'm',
			'य': 'y',
			'र': 'r',
			'ल': 'l',
			'व': 'b',
			'श': 's\u0002',
			'ष': 's\u0002',
			'स': 's',
			'ह': 'h',
		};
		const matras = {
			'\u093e': 'a',
			'\u093f': 'i',
			'\u0940': 'i',
			'\u0941': 'u',
			'\u0942': 'u',
			'\u0947': 'e',
			'\u0948': 'ai',
			'\u094b': 'o',
			'\u094c': 'au',
			'\u0943': 'ri',
			'\u094d': '',
		};
		const vowels = {
			'अ': 'a',
			'आ': 'a',
			'इ': 'i',
			'ई': 'i',
			'उ': 'u',
			'ऊ': 'u',
			'ए': 'e',
			'ऐ': 'ai',
			'ओ': 'o',
			'औ': 'au',
			'ऋ': 'ri',
			'ॐ': 'om',
		};
		const chars = Array.from(String(input || ''));
		let out = '';
		let i = 0;
		while (i < chars.length) {
			const c = chars[i];
			if (c === 'ज' && chars[i + 1] === '\u094d' && chars[i + 2] === 'ञ') {
				out += 'gy';
				i += 3;
				if (matras[chars[i]] === '') {
					i += 1;
				} else if (matras[chars[i]]) {
					out += matras[chars[i]];
					i += 1;
				} else {
					out += '\u0001';
				}
				continue;
			}
			if (consonants[c]) {
				out += consonants[c];
				const mark = matras[chars[i + 1]];
				if (mark === '') {
					i += 2;
				} else if (mark) {
					out += mark;
					i += 2;
				} else {
					out += '\u0001';
					i += 1;
				}
				if (chars[i] === '\u093c') {
					i += 1;
				}
				continue;
			}
			if (vowels[c]) {
				out += vowels[c];
				i += 1;
				continue;
			}
			if (c === '\u0902' || c === '\u0901') {
				out += 'n';
				i += 1;
				continue;
			}
			if (/[a-z0-9]/i.test(c)) {
				out += c.toLowerCase();
			}
			i += 1;
		}
		return out;
	}

	function romanMatches(roman, query) {
		const same = (left, right) => {
			if (left === right) {
				return true;
			}
			const labial = { b: true, v: true, w: true };
			return !!(labial[left] && labial[right]);
		};
		const walk = (start) => {
			let i = start;
			let j = 0;
			let required = false;
			while (j < query.length) {
				if (i >= roman.length) {
					return false;
				}
				const mark = roman.charAt(i);
				if (mark === '\u0001') {
					if (query.charAt(j) === 'a') {
						i += 1;
						j += 1;
					} else {
						i += 1;
					}
					continue;
				}
				if (mark === '\u0002') {
					if (query.charAt(j) === 'h') {
						i += 1;
						j += 1;
					} else {
						i += 1;
					}
					continue;
				}
				if (query.charAt(j) === 'f' && mark === 'p' && roman.charAt(i + 1) === '\u0002') {
					i += 2;
					j += 1;
					required = true;
					continue;
				}
				if (same(mark, query.charAt(j))) {
					i += 1;
					j += 1;
					required = true;
					continue;
				}
				return false;
			}
			return required;
		};
		let start = 0;
		while (start < roman.length) {
			if (walk(start)) {
				return true;
			}
			start += 1;
		}
		return false;
	}

	function searchTitle(person, query) {
		if (isSpouseMatch(person, query)) {
			return `${spouseName(person.data.spouse)} · श्रीमती`;
		}
		if (person.data['english-name']) {
			return `${person.data.name} · ${person.data['english-name']}`;
		}
		return person.data.name || '';
	}

	function ancestorContext(person) {
		const names = [];
		let current = person;
		while (current) {
			names.unshift(current.data.name || '');
			current = current.parent;
		}
		if (names.length < 2) {
			return '';
		}
		return names.join(' › ');
	}

	function wifeIsBlank(value) {
		if (!value) {
			return true;
		}
		const name = (typeof value === 'string' ? value : String(value.name || '')).trim();
		const image = typeof value === 'object' && value.image ? String(value.image).trim() : '';
		if (image) {
			return false;
		}
		return !name || name === 'Name of Wife';
	}

	function attachWives(node) {
		if (!node || typeof node !== 'object') {
			return;
		}
		const wife = node.spouse != null && node.spouse !== '' ? node.spouse : node['श्रीमती'];
		if (wifeIsBlank(wife)) {
			if (node.spouse != null && wifeIsBlank(node.spouse)) {
				delete node.spouse;
			}
		} else if ((node.spouse == null || node.spouse === '') && node['श्रीमती']) {
			node.spouse = node['श्रीमती'];
		}
		const kids = node.children;
		if (Array.isArray(kids)) {
			kids.forEach(attachWives);
		}
	}

	function appendLineage(parent, node) {
		const chain = [];
		let current = node;
		while (current) {
			chain.unshift(current);
			current = current.parent;
		}
		if (chain.length < 2) {
			return;
		}
		const line = document.createElement('p');
		line.className = 'detail-lineage';
		chain.forEach((person, index) => {
			if (index) {
				line.appendChild(document.createTextNode(' › '));
			}
			if (index === chain.length - 1) {
				const span = document.createElement('span');
				span.textContent = person.data.name || '';
				line.appendChild(span);
			} else {
				const button = document.createElement('button');
				button.type = 'button';
				button.textContent = person.data.name || '';
				button.addEventListener('click', () => {
					selectNode(person);
				});
				line.appendChild(button);
			}
		});
		parent.appendChild(line);
	}

	function photoFigure(image, caption) {
		const fig = document.createElement('figure');
		appendPhoto(fig, image);
		if (caption) {
			const cap = document.createElement('figcaption');
			cap.className = 'photo-caption';
			cap.textContent = caption;
			fig.appendChild(cap);
		}
		return fig;
	}

	function appendPortrait(parent, record) {
		const partner = record && record.spouse;
		const ownSrc = photoSrc(record && record.image);
		const spouseSrc = partner && typeof partner === 'object' ? photoSrc(partner.image) : '';
		if (!ownSrc && !spouseSrc) {
			return;
		}
		const row = document.createElement('div');
		row.className = 'detail-photos';
		const both = !!(ownSrc && spouseSrc);
		if (ownSrc) {
			row.appendChild(photoFigure(record.image, both ? (record.name || '') : ''));
		}
		if (spouseSrc) {
			row.appendChild(photoFigure(partner.image, `श्रीमती: ${spouseName(partner)}`));
		}
		parent.appendChild(row);
	}

	function appendText(parent, tag, className, text) {
		const el = document.createElement(tag);
		if (className) {
			el.className = className;
		}
		el.textContent = text;
		parent.appendChild(el);
	}

	function appendPair(parent, label, value) {
		const row = document.createElement('p');
		row.className = 'detail-row';
		const strong = document.createElement('span');
		strong.className = 'detail-label';
		strong.textContent = `${label}: `;
		row.appendChild(strong);
		row.appendChild(document.createTextNode(value));
		parent.appendChild(row);
	}

	function appendTags(parent, tags) {
		if (!tags.length) {
			return;
		}
		const wrap = document.createElement('div');
		wrap.className = 'tag-list';
		tags.forEach(tag => {
			const chip = document.createElement('span');
			chip.className = 'tag-chip';
			const swatch = document.createElement('span');
			swatch.className = 'legend-swatch';
			swatch.style.background = tagColor(tag);
			chip.appendChild(swatch);
			chip.appendChild(document.createTextNode(tag));
			wrap.appendChild(chip);
		});
		parent.appendChild(wrap);
	}

	function appendExtras(parent, record) {
		if (!record || typeof record !== 'object') {
			return;
		}
		Object.keys(record).forEach(key => {
			if (isReserved(key)) {
				return;
			}
			const printed = formatExtra(record[key]);
			if (!printed) {
				return;
			}
			appendPair(parent, key, printed);
		});
	}

	function renderDetail(node) {
		const panel = document.getElementById('detail');
		const body = document.getElementById('detail-body');
		const record = node.data;
		body.innerHTML = '';
		panel.hidden = false;
		appendLineage(body, node);
		appendPortrait(body, record);
		if (focusSpouse && record.spouse) {
			appendText(body, 'p', 'detail-kicker', 'श्रीमती');
			appendText(body, 'h2', '', spouseName(record.spouse));
			if (typeof record.spouse === 'object') {
				if (record.spouse.gender) {
					appendPair(body, 'Gender', record.spouse.gender);
				}
				const spouseAbout = bioText(record.spouse.bio);
				if (spouseAbout) {
					appendText(body, 'p', 'person-bio', spouseAbout);
				}
				appendTags(body, tagsOf(record.spouse));
				appendExtras(body, record.spouse);
			}
			return;
		}
		appendText(body, 'h2', '', record.name || '');
		if (record['english-name']) {
			appendText(body, 'p', 'detail-kicker', record['english-name']);
		}
		const about = bioText(record.bio);
		if (about) {
			appendText(body, 'p', 'person-bio', about);
		}
		if (record.gender) {
			appendPair(body, 'Gender', record.gender);
		}
		const kids = node.children || node._children || [];
		appendPair(body, 'Children', String(kids.length));
		appendTags(body, tagsOf(record));
		const partner = spouseName(record.spouse);
		if (partner) {
			appendPair(body, 'श्रीमती', partner);
			const spouseAbout = bioText(record.spouse && record.spouse.bio);
			if (spouseAbout) {
				appendText(body, 'p', 'person-bio', spouseAbout);
			}
			appendTags(body, tagsOf(record.spouse));
		}
		appendExtras(body, record);
	}

	function renderLegend() {
		if (!root) {
			return;
		}
		const legend = document.getElementById('legend');
		const seen = {};
		const order = [];
		const people = [];
		collectPeople(root, people);
		people.forEach(person => {
			tagsOf(person.data).concat(tagsOf(person.data.spouse)).forEach(tag => {
				const key = tag.toLowerCase();
				if (!seen[key]) {
					seen[key] = tag;
					order.push(tag);
				}
			});
		});
		legend.innerHTML = '';
		if (!order.length) {
			legend.hidden = true;
			return;
		}
		legend.hidden = false;
		const title = document.createElement('span');
		title.className = 'legend-title';
		title.textContent = 'Tags';
		legend.appendChild(title);
		order.forEach(tag => {
			const button = document.createElement('button');
			button.type = 'button';
			button.className = 'legend-item';
			if (activeTag && activeTag === tag.toLowerCase()) {
				button.className += ' is-active';
			}
			button.setAttribute('aria-pressed', activeTag === tag.toLowerCase() ? 'true' : 'false');
			const swatch = document.createElement('span');
			swatch.className = 'legend-swatch';
			swatch.style.background = tagColor(tag);
			button.appendChild(swatch);
			button.appendChild(document.createTextNode(tag));
			button.addEventListener('click', () => {
				const key = tag.toLowerCase();
				activeTag = activeTag === key ? null : key;
				update(selected || root);
			});
			legend.appendChild(button);
		});
	}

	function photoSrc(value) {
		const raw = String(value || '').trim();
		if (!raw) {
			return '';
		}
		if (/^https?:\/\//i.test(raw) || raw.charAt(0) === '/' || raw.indexOf('images/') === 0) {
			return raw;
		}
		const file = raw.split(/[/\\]/).pop();
		return `images/people/${file}`;
	}

	function appendPhoto(parent, value) {
		const src = photoSrc(value);
		if (!src) {
			return;
		}
		const img = document.createElement('img');
		img.className = 'detail-photo';
		img.alt = '';
		img.src = src;
		img.addEventListener('error', () => {
			img.remove();
		});
		parent.appendChild(img);
	}

	function isPhone() {
		return window.matchMedia('(max-width: 800px)').matches;
	}

	function renderPeople(node) {
		const page = document.getElementById('people');
		if (!page) {
			return;
		}
		const record = node.data;
		page.innerHTML = '';
		const card = document.createElement('article');
		card.className = 'person-card';
		if (node.parent) {
			const back = document.createElement('button');
			back.type = 'button';
			back.className = 'person-back';
			back.textContent = node.parent.data.name || '';
			back.addEventListener('click', () => {
				selectNode(node.parent, { center: false });
			});
			card.appendChild(back);
		}
		appendLineage(card, node);
		appendPortrait(card, record);
		appendText(card, 'h2', '', record.name || '');
		if (record['english-name']) {
			appendText(card, 'p', 'detail-kicker', record['english-name']);
		}
		const about = bioText(record.bio);
		if (about) {
			appendText(card, 'p', 'person-bio', about);
		}
		if (record.gender) {
			appendPair(card, 'Gender', record.gender);
		}
		appendTags(card, tagsOf(record));
		const partner = spouseName(record.spouse);
		if (partner) {
			appendPair(card, 'श्रीमती', partner);
			const spouseAbout = bioText(record.spouse && record.spouse.bio);
			if (spouseAbout) {
				appendText(card, 'p', 'person-bio', spouseAbout);
			}
			appendTags(card, tagsOf(record.spouse));
		}
		appendExtras(card, record);
		page.appendChild(card);

		const kids = node.children || node._children || [];
		if (!kids.length) {
			return;
		}
		appendText(page, 'h3', 'people-heading', 'Children');
		const list = document.createElement('div');
		list.className = 'child-list';
		kids.forEach(child => {
			const button = document.createElement('button');
			button.type = 'button';
			button.className = 'child-button';
			const title = document.createElement('span');
			title.className = 'child-name';
			title.textContent = child.data.name || '';
			button.appendChild(title);
			const notes = [];
			const married = spouseName(child.data.spouse);
			if (married) {
				notes.push(`श्रीमती: ${married}`);
			}
			const count = (child.children || child._children || []).length;
			if (count) {
				notes.push(String(count));
			}
			if (notes.length) {
				const meta = document.createElement('span');
				meta.className = 'child-meta';
				meta.textContent = notes.join(' · ');
				button.appendChild(meta);
			}
			button.addEventListener('click', () => {
				selectNode(child, { center: false });
			});
			list.appendChild(button);
		});
		page.appendChild(list);
	}

	function showTooltip(text, anchor) {
		if (isPhone() && !document.body.classList.contains('show-chart')) {
			return;
		}
		const tip = document.getElementById('tooltip');
		tip.textContent = text;
		tip.hidden = false;
		const rect = anchor.getBoundingClientRect();
		const tipRect = tip.getBoundingClientRect();
		let left = rect.left + rect.width / 2 - tipRect.width / 2;
		let top = rect.top - tipRect.height - 8;
		if (top < 64) {
			top = rect.bottom + 8;
		}
		if (left < 8) {
			left = 8;
		}
		if (left + tipRect.width > window.innerWidth - 8) {
			left = window.innerWidth - 8 - tipRect.width;
		}
		tip.style.left = `${left}px`;
		tip.style.top = `${top}px`;
	}

	function hideTooltip() {
		const tip = document.getElementById('tooltip');
		if (tip) {
			tip.hidden = true;
		}
	}
});
