/* graph.js — D3.js force-directed graph for the M+ Research Guide.
 *
 * Adapted from graph.js in the M+ Collection Explorer
 * (https://github.com/RCtesting/mplus_collection_explorer), which renders
 * the M+ collection as a force-directed tag graph. Only the D3 data
 * presentation approach is reused here: force simulation, zoom, drag,
 * hover highlighting and click-to-open a detail panel. No collection data,
 * articles or archives pages were copied.
 *
 * Exposes window.GuideGraph.createGuideGraph(container, data, options).
 * Data shape: { nodes: [{ id, count, color, type, typeLabel }], links: [{ source, target, weight }] }
 * Clicking a node dispatches a 'guide:click' CustomEvent with detail { guide: <node id> }.
 */
(function () {
  function createGuideGraph(container, data, options = {}) {
    if (!window.d3) throw new Error('D3 is required. Include d3 v7 before graph.js');
    const d3 = window.d3;

    const dataset = data || { nodes: [], links: [] };

    const containerSel = typeof container === 'string' ? d3.select(container) : d3.select(container);
    const width = options.width || containerSel.node().clientWidth || window.innerWidth || 800;
    const height = options.height || containerSel.node().clientHeight || (window.innerHeight - 80) || 600;

    let svg;
    if (containerSel.node().tagName.toLowerCase() === 'svg') {
      svg = containerSel;
      svg.attr('viewBox', `0 0 ${width} ${height}`).attr('preserveAspectRatio', 'xMidYMid meet');
    } else {
      svg = containerSel.append('svg').attr('width', '100%').attr('height', '100%').attr('viewBox', `0 0 ${width} ${height}`);
    }

    const zoomLayer = svg.append('g').attr('class', 'zoom-layer');

    const zoom = d3.zoom().scaleExtent([0.3, 4]).on('zoom', (event) => {
      zoomLayer.attr('transform', event.transform);
    });
    svg.call(zoom).on('dblclick.zoom', null);

    const linkGroup = zoomLayer.append('g').attr('class', 'links');
    const nodeGroup = zoomLayer.append('g').attr('class', 'nodes');

    const countExtent = d3.extent(dataset.nodes, (d) => d.count || 1);
    const radius = d3.scaleSqrt().domain(countExtent).range([5, 30]);
    const linkWeightExtent = d3.extent(dataset.links, (d) => d.weight || 1);
    const linkWidth = d3.scaleLinear().domain(linkWeightExtent).range([0.5, 4]);
    const linkOpacityScale = d3.scaleLinear().domain(linkWeightExtent).range([0.15, 0.6]);

    // Adaptive force parameters based on node count
    const nodeCount = dataset.nodes.length;
    const chargeStrength = nodeCount > 50 ? -1200 : nodeCount > 30 ? -1000 : -800;
    const linkDist = nodeCount > 50 ? 200 : nodeCount > 30 ? 160 : 120;
    const collisionPad = nodeCount > 50 ? 25 : 20;

    const simulation = d3
      .forceSimulation(dataset.nodes)
      .force('link', d3.forceLink(dataset.links).id((d) => d.id)
        .distance(linkDist)
        .strength(0.08))
      .force('charge', d3.forceManyBody().strength(chargeStrength).distanceMax(1200))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide((d) => radius(d.count || 1) + collisionPad))
      .force('x', d3.forceX(width / 2).strength(0.03))
      .force('y', d3.forceY(height / 2).strength(0.03));

    const links = linkGroup
      .selectAll('path')
      .data(dataset.links)
      .join('path')
      .attr('class', 'link')
      .attr('stroke', '#64748b')
      .attr('stroke-opacity', (d) => linkOpacityScale(d.weight || 1))
      .attr('stroke-width', (d) => linkWidth(d.weight || 1))
      .attr('fill', 'none');

    const nodes = nodeGroup
      .selectAll('g.node')
      .data(dataset.nodes)
      .join('g')
      .attr('class', 'node')
      .style('cursor', 'pointer')
      .call(
        d3
          .drag()
          .on('start', (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.__down = { t: Date.now(), x: event.x, y: event.y };
            d.__moved = false;
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d) => {
            if (d.__down && !d.__moved) {
              const dx = event.x - d.__down.x;
              const dy = event.y - d.__down.y;
              if (Math.hypot(dx, dy) > 5) d.__moved = true;
            }
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      )
      .on('click', (event, d) => {
        const dt = d.__down ? (Date.now() - d.__down.t) : 9999;
        const isQuick = dt < 300 && !d.__moved;
        if (isQuick) {
          // Dispatch event for main.js to handle (open side panel)
          window.dispatchEvent(new CustomEvent('guide:click', { detail: { guide: d.id } }));
        }
      })
      .on('mouseover', function (event, d) {
        nodes.selectAll('circle')
          .attr('opacity', (o) => (isConnected(d, o) ? 1 : 0.15))
          .style('filter', (o) => isConnected(d, o) && o.id !== d.id ? 'brightness(1.3) drop-shadow(0 0 8px currentColor)' : null);
        nodes.selectAll('text').attr('opacity', (o) => (isConnected(d, o) ? 1 : 0.15));
        links
          .attr('stroke-opacity', (l) => (l.source.id === d.id || l.target.id === d.id ? 0.9 : 0.03))
          .attr('stroke', (l) => (l.source.id === d.id || l.target.id === d.id ? '#E6A817' : '#64748b'))
          .attr('stroke-dasharray', (l) => (l.source.id === d.id || l.target.id === d.id ? '5,3' : '0'))
          .style('animation', (l) => (l.source.id === d.id || l.target.id === d.id ? 'dash 0.5s linear infinite' : 'none'));
      })
      .on('mouseout', function () {
        nodes.selectAll('circle')
          .attr('opacity', 1)
          .style('filter', null);
        nodes.selectAll('text').attr('opacity', 1);
        links
          .attr('stroke-opacity', (d) => linkOpacityScale(d.weight || 1))
          .attr('stroke', '#64748b')
          .attr('stroke-dasharray', '0')
          .style('animation', 'none');
      });

    nodes.append('circle')
      .attr('r', (d) => radius(d.count || 1))
      .attr('fill', (d) => d.color || '#4ecdc4')
      .attr('stroke', '#0b1120')
      .attr('stroke-width', 2);

    nodes.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', (d) => radius(d.count || 1) + 14)
      .attr('fill', '#e5e7eb')
      .style('font-size', '11px')
      .style('font-weight', '500')
      .style('pointer-events', 'none')
      .text((d) => d.id.length > 18 ? d.id.substring(0, 18) + '…' : d.id);

    nodes.append('text')
      .attr('class', 'badge')
      .attr('text-anchor', 'middle')
      .attr('dy', (d) => radius(d.count || 1) + 26)
      .attr('fill', '#8b949e')
      .style('font-size', '10px')
      .style('pointer-events', 'none')
      .text((d) => d.typeLabel || '');

    const adjacency = new Map();
    for (const l of dataset.links) {
      const s = typeof l.source === 'object' ? l.source.id : l.source;
      const t = typeof l.target === 'object' ? l.target.id : l.target;
      adjacency.set(`${s}|${t}`, true);
      adjacency.set(`${t}|${s}`, true);
    }
    function isConnected(a, b) {
      if (a.id === b.id) return true;
      return adjacency.get(`${a.id}|${b.id}`) || false;
    }

    simulation.on('tick', () => {
      links.attr('d', (d) => {
        const dx = d.target.x - d.source.x;
        const dy = d.target.y - d.source.y;
        const dr = Math.sqrt(dx * dx + dy * dy) * 1.5; // Curve radius
        return `M${d.source.x},${d.source.y}A${dr},${dr} 0 0,1 ${d.target.x},${d.target.y}`;
      });

      nodes.attr('transform', (d) => `translate(${d.x},${d.y})`);
    });

    function resize() {
      // If using viewBox, centering force update is enough
      const bbox = svg.node().viewBox.baseVal;
      const cx = (bbox && bbox.width ? bbox.width : width) / 2;
      const cy = (bbox && bbox.height ? bbox.height : height) / 2;
      simulation.force('center', d3.forceCenter(cx, cy));
      simulation.alpha(0.2).restart();
    }
    window.addEventListener('resize', resize);

    return {
      destroy() {
        window.removeEventListener('resize', resize);
        simulation.stop();
        // Only clear children, don't remove the SVG element itself
        svg.selectAll('*').remove();
      },
      resetZoom() {
        svg.transition().duration(300).call(zoom.transform, d3.zoomIdentity);
      },
      zoomIn() {
        svg.transition().duration(200).call(zoom.scaleBy, 1.3);
      },
      zoomOut() {
        svg.transition().duration(200).call(zoom.scaleBy, 0.7);
      },
      getData() { return dataset; }
    };
  }

  window.GuideGraph = { createGuideGraph };
})();
