/**
 * The kit's charts. Import from `@iluisa/strata/kit` (or `@iluisa/strata/kit/charts`).
 */
export { TimeSeriesChart, Sparkline, type TimeSeriesChartProps } from './TimeSeriesChart';
export { BarChart, type BarChartProps } from './BarChart';
export { ChartFrame, type ChartFrameProps, type ChartHeight } from './ChartFrame';
export {
  seriesStyles, summarize, describeBucket, keyAction, moveCursor, totals,
  PALETTE_SLOTS, type ChartSeries, type ChartX, type SeriesStyle, type Summary,
} from './model';
export {
  formatNumber, formatCompact, formatTimeTick, formatInstant, formatSpan, type ValueFormat, type TimeGranularity,
} from './format';
export { niceDomain, niceStep, timeTicks, bucketLabelIndices } from './scale';
