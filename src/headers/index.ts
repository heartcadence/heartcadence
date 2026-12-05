// The list of features that add hosts to the Content-Security-Policy. One line per feature, in this file only,
// so every change to what the live site may load shows up here in review.
// To register a feature, add a line like:
//   export { default as booking } from './booking';
// To remove it, delete that line (and the feature's file). See docs/integrations/feature-foundations.md.
export {};
export { default as analytics } from './analytics';
export { default as booking } from './booking';
