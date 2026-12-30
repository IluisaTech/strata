import { choice, defineBlock, image, list, number, rich, text } from './define';

export const prose = defineBlock({
  type: 'article.text', label: 'Text', category: 'Article',
  props: { text: rich({ label: 'Text', default: 'Start writing here.', max: 20000,
    marks: ['bold', 'italic', 'link', 'code'], blocks: ['paragraph', 'heading3', 'heading4', 'list'] }) },
  render: (p, ctx) => <div className="forum-prose" {...ctx.prop('text')} dangerouslySetInnerHTML={p.text} />,
});

export const figure = defineBlock({
  type: 'article.image', label: 'Image', category: 'Article',
  props: { picture: image({ label: 'Image' }), caption: text({ label: 'Caption', default: '', max: 500 }) },
  render: (p, ctx) => <figure className="article-figure">
    {p.picture ? <img src={p.picture.src} alt={p.picture.decorative ? '' : p.picture.alt} loading="lazy" /> :
      ctx.edit && <p>Choose an image in Block settings.</p>}
    {(p.caption || ctx.edit) && <figcaption {...ctx.prop('caption')}>{p.caption}</figcaption>}
  </figure>,
});

export const chart = defineBlock({
  type: 'article.chart', label: 'Chart', category: 'Article',
  props: {
    title: text({ label: 'Chart title', default: 'Chart', max: 160 }),
    style: choice(['Bars', 'Line'], { label: 'Chart type', default: 'Bars' }),
    points: list({ label: text({ label: 'Label', max: 100 }), value: number({ label: 'Value', default: 0 }) },
      { label: 'Data points', max: 24, default: [{ label: 'A', value: 1 }, { label: 'B', value: 2 }] }),
  },
  render: (p, ctx) => {
    const values = p.points.map(point => point.value);
    const min = Math.min(0, ...values), max = Math.max(0, ...values);
    const y = (v: number) => 96 - (v - min) / (max - min || 1) * 90;
    const width = 400 / Math.max(1, values.length);
    const x = (i: number) => (i + 0.5) * width;
    return <figure className="article-figure article-data">
      <figcaption {...ctx.prop('title')}>{p.title}</figcaption>
      <svg viewBox="0 0 400 104" aria-hidden="true" className="article-chart">
        <path d={`M0 ${y(0)}H400`} stroke="currentColor" opacity=".3" />
        {p.style === 'Line' && <polyline fill="none" stroke="currentColor" strokeWidth="2"
          points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />}
        {p.points.map((point, i) => p.style === 'Line' ? <circle key={point.id} cx={x(i)} cy={y(point.value)} r="3" /> :
          <rect key={point.id} x={x(i) - width * .3} width={width * .6} y={Math.min(y(point.value), y(0))}
            height={Math.abs(y(point.value) - y(0))} rx="2" />)}
      </svg>
      <dl>{p.points.map(point => <div key={point.id} {...ctx.item(point.id)}>
        <dt {...ctx.prop('label')}>{point.label}</dt><dd>{point.value}</dd></div>)}</dl>
    </figure>;
  },
});

export const diagram = defineBlock({
  type: 'article.diagram', label: 'Process diagram', category: 'Article',
  props: {
    title: text({ label: 'Diagram title', default: 'Process', max: 160 }),
    steps: list({ label: text({ label: 'Step name', max: 100 }) }, { label: 'Steps', max: 16,
      default: [{ label: 'Input' }, { label: 'Process' }, { label: 'Output' }] }),
  },
  render: (p, ctx) => <figure className="article-figure article-data"><figcaption {...ctx.prop('title')}>{p.title}</figcaption>
    <ol className="article-flow">{p.steps.map((step, i) => <li key={step.id} {...ctx.item(step.id)}>
      {i > 0 && <span aria-hidden="true">→</span>}<span {...ctx.prop('label')}>{step.label}</span>
    </li>)}</ol></figure>,
});
