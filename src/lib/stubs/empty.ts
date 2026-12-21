// jsPDF's optional HTML and SVG renderers (html2canvas, canvg, dompurify) are never used:
// reports are drawn with jsPDF primitives. Aliasing them here keeps them out of the bundle.
const unavailable = () => {
  throw new Error("This optional jsPDF feature is not included in LifeWealth.");
};
export default unavailable;
