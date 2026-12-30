/**
 * Fixtures for the Markdown editor's tests (not shipped: `testutil` is
 * outside the build). The clipboard fixtures are hand-written in the shape
 * each source puts on the clipboard.
 */

/** Markdown that must survive the rich editor untouched. */
export const RICH_CORPUS: Record<string, string> = {
  'headings, ATX and setext': '# One\n## Two ##\n###### Six\n\nSetext\n======\n\nSub\n---\n',
  'inline marks': '**bold** __bold__ *it* _it_ ~~gone~~ `code` ``a ` b`` ***both***',
  'links and addresses': '[text](https://example.com "t") <https://example.org> https://bare.example.com [ref][1]\n\n[1]: https://example.net',
  'lists and tasks': '- one\n  - nested\n1. first\n2) second\n- [ ] open\n- [x] done\n* [X] caps',
  'quotes and rules': '> quoted\n> > deeper\n\n---\n***\n___',
  'fences and tables': '```ts title="x"\nconst a = 1;\n```\n\n~~~\nraw\n~~~\n\n| a | b |\n|:--|--:|\n| 1 | 2 |',
  pictures: '![A chart](/media/chart.png "Chart") ![](/media/rule.png "decorative")',
  'whitespace and odd input': '  lead\t tabs  \n\n\n trailing   \n nbsp   zwsp ​ \u{1F600}',
  'html and escapes': '<details><summary>x</summary>\n\n\\*not\\* &amp; <!-- c -->\n</details>',
  footnotes: 'A claim.[^1]\n\n[^1]: The source.',
  'front matter': '---\ntitle: Notes\ntags: [a, b]\n---\n\n# Body',
  'CRLF document': '# Title\r\n\r\n- [ ] task\r\n**b**\r\n',
  'no final newline': 'last line',
  'only a final newline': '\n',
  empty: '',
};

/**
 * Word for Windows / Microsoft 365 desktop: `mso-` styles, `MsoNormal` and
 * `MsoListParagraphCxSp*` classes, list markers in `mso-list:Ignore` spans
 * inside `<![if !supportLists]>` blocks, `<o:p>` elements, cell text in `<p>`.
 */
export const WORD_HTML = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta http-equiv=Content-Type content="text/html; charset=utf-8"><meta name=Generator content="Microsoft Word 15"><style><!-- p.MsoNormal {margin:0in; font-size:11.0pt; font-family:"Calibri",sans-serif;} --></style></head>
<body lang=EN-US style='tab-interval:.5in;word-wrap:break-word'><!--StartFragment-->
<h1 style='margin-top:12.0pt'><span style='font-family:"Calibri Light",sans-serif;color:#2F5496'>Meeting notes<o:p></o:p></span></h1>
<p class=MsoNormal><b><span style='font-size:12.0pt;color:red'>Bold</span></b><span style='font-family:"Times New Roman"'> and </span><i><span style='color:#7030A0'>italic</span></i> and <s>gone</s> <u>under</u> <a href="https://example.com/doc"><span style='color:#0563C1'>a link</span></a><o:p></o:p></p>
<p class=MsoListParagraphCxSpFirst style='text-indent:-.25in;mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-family:Symbol;mso-fareast-font-family:Symbol'><span style='mso-list:Ignore'>·<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; </span></span></span><![endif]>First<o:p></o:p></p>
<p class=MsoListParagraphCxSpMiddle style='margin-left:1.0in;mso-add-space:auto;text-indent:-.25in;mso-list:l0 level2 lfo1'><![if !supportLists]><span style='font-family:"Courier New"'><span style='mso-list:Ignore'>o<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span></span><![endif]>Nested<o:p></o:p></p>
<p class=MsoListParagraphCxSpLast style='text-indent:-.25in;mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-family:Symbol'><span style='mso-list:Ignore'>·<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span></span><![endif]>Second<o:p></o:p></p>
<p class=MsoNormal><o:p>&nbsp;</o:p></p>
<p class=MsoListParagraphCxSpFirst style='text-indent:-.25in;mso-list:l1 level1 lfo2'><![if !supportLists]><span><span style='mso-list:Ignore'>1.<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span></span><![endif]>Step one<o:p></o:p></p>
<p class=MsoListParagraphCxSpLast style='text-indent:-.25in;mso-list:l1 level1 lfo2'><![if !supportLists]><span><span style='mso-list:Ignore'>2.<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span></span><![endif]>Step two<o:p></o:p></p>
<table class=MsoTableGrid border=1 cellspacing=0 cellpadding=0 style='border-collapse:collapse;border:none'>
<tr><td width=200 valign=top style='border:solid windowtext 1.0pt'><p class=MsoNormal><b>Name<o:p></o:p></b></p></td><td width=200 valign=top style='border:solid windowtext 1.0pt'><p class=MsoNormal><b>Role<o:p></o:p></b></p></td></tr>
<tr><td width=200 valign=top><p class=MsoNormal>Ada<o:p></o:p></p></td><td width=200 valign=top><p class=MsoNormal>Lead<o:p></o:p></p><p class=MsoNormal>and reviewer<o:p></o:p></p></td></tr>
</table>
<!--EndFragment--></body></html>`;

export const WORD_MD = `# Meeting notes

**Bold** and _italic_ and ~~gone~~ under [a link](https://example.com/doc)

- First
  - Nested
- Second

1. Step one
2. Step two

| **Name** | **Role** |
| --- | --- |
| Ada | Lead and reviewer |`;

/**
 * Outlook (Word's HTML engine): `MsoNormal` paragraphs, a coloured
 * signature-ish font, `&nbsp;` spacer paragraphs.
 */
export const OUTLOOK_HTML = `<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta name=Generator content="Microsoft Word 15 (filtered medium)"><style>p.MsoNormal{margin:0in;font-size:11.0pt}</style></head><body lang=EN-US link="#0563C1"><div class=WordSection1>
<p class=MsoNormal><span style='font-size:11.0pt;font-family:"Calibri",sans-serif;color:#1F497D'>Hi team,<o:p></o:p></span></p>
<p class=MsoNormal><span style='color:#1F497D'><o:p>&nbsp;</o:p></span></p>
<p class=MsoNormal><span style='color:#1F497D'>The <b>launch</b> moves to Friday.<o:p></o:p></span></p>
</div></body></html>`;

export const OUTLOOK_MD = 'Hi team,\n\nThe **launch** moves to Friday.';

/**
 * Google Docs: the `<b style="font-weight:normal" id="docs-internal-guid-…">`
 * wrapper, styled spans for bold / italic / strikethrough, nested lists as a
 * `<ul>` inside a `<ul>`, checklist items as `role="checkbox"`.
 */
export const GDOCS_HTML = `<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1a2b3c4d-7fff-0d8e-9c10-11aa22bb33cc"><h2 dir="ltr" style="line-height:1.38;margin-top:18pt;margin-bottom:6pt;"><span style="font-size:16pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:400;font-style:normal;font-variant:normal;text-decoration:none;vertical-align:baseline;white-space:pre;white-space:pre-wrap;">Plan</span></h2><p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:700;font-style:normal;text-decoration:none;vertical-align:baseline;white-space:pre-wrap;">Ship</span><span style="font-size:11pt;font-family:Arial,sans-serif;font-weight:400;"> it, </span><span style="font-size:11pt;font-family:Arial,sans-serif;font-weight:400;font-style:italic;">soon</span><span style="font-size:11pt;font-weight:400;"> or </span><span style="font-size:11pt;font-weight:400;text-decoration:line-through;-webkit-text-decoration-skip:none;">never</span></p><ul style="margin-top:0;margin-bottom:0;padding-inline-start:48px;"><li dir="ltr" style="list-style-type:disc;font-size:11pt;font-family:Arial,sans-serif;" aria-level="1"><p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;" role="presentation"><span style="font-size:11pt;font-weight:400;">Alpha</span></p></li><ul style="margin-top:0;margin-bottom:0;padding-inline-start:48px;"><li dir="ltr" style="list-style-type:circle;font-size:11pt;" aria-level="2"><p dir="ltr" role="presentation"><span style="font-size:11pt;font-weight:400;">Beta</span></p></li></ul><li dir="ltr" style="list-style-type:disc;" aria-level="1"><p dir="ltr" role="presentation"><span style="font-size:11pt;font-weight:400;">Gamma</span></p></li></ul><br /><ul class="lst-kix_checklist" style="margin-top:0;margin-bottom:0;"><li dir="ltr" role="checkbox" aria-checked="true" style="list-style-type:none;" aria-level="1"><p dir="ltr" role="presentation"><span style="font-size:11pt;text-decoration:line-through;font-weight:400;">Done item</span></p></li><li dir="ltr" role="checkbox" aria-checked="false" style="list-style-type:none;" aria-level="1"><p dir="ltr" role="presentation"><span style="font-size:11pt;font-weight:400;">Open item</span></p></li></ul><p dir="ltr"><a href="https://docs.example.com/x" style="text-decoration:none;"><span style="font-size:11pt;color:#1155cc;background-color:transparent;font-weight:400;text-decoration:underline;-webkit-text-decoration-skip:none;">a link</span></a></p></b><br class="Apple-interchange-newline">`;

export const GDOCS_MD = `## Plan

**Ship** it, _soon_ or ~~never~~

- Alpha
  - Beta
- Gamma

* [x] Done item
* [ ] Open item

[a link](https://docs.example.com/x)`;

/** Quip: plain HTML; a checklist is a `ul.checklist` whose done items carry `checked`. */
export const QUIP_HTML = `<h1 id="ABC9CA1X2Yz">Launch checklist</h1><p id="ABC9CAj6pQq" class="line">Owner: <b>Sam</b></p><ul class="checklist" id="ABC9CA2" ><li id="ABC9CAa" class="checked" value="1"><span>Draft</span><br></li><li id="ABC9CAb" class="" value="1"><span>Review</span><br></li></ul><ul id="ABC9CA3"><li id="ABC9CAc" value="1"><span>Plain</span><br><ul><li><span>Inner</span></li></ul></li></ul><table id="ABC9CA4" title="Sheet1" style="border-collapse: collapse"><thead><tr><th id="s:a">Item</th><th id="s:b">State</th></tr></thead><tbody><tr><td id="s:c" style="background-color:#fff2cc"><span>Docs</span></td><td id="s:d"><i>done</i></td></tr></tbody></table>`;

export const QUIP_MD = `# Launch checklist

Owner: **Sam**

- [x] Draft
- [ ] Review

* Plain
  - Inner

| Item | State |
| --- | --- |
| Docs | _done_ |`;

/** A web page: fonts, colours, a tracking pixel, a script, an unsafe link. */
export const WEB_HTML = `<div class="post" style="font-family: Georgia; color: #333"><h3 style="color:purple" class="title">Why</h3><p>Plain <font color="red" size="5">loud</font> text with <span style="font-weight:bold">weight</span>, an <img src="https://tracker.example/pixel.gif" alt="" width="1" height="1">pixel, <img src="/media/ok.png" alt="Our chart"> and <a href="javascript:alert(1)">bad link</a>.</p><script>alert(1)</script><blockquote class="q"><p>Quoted</p></blockquote><pre class="code"><code class="language-js">let x = 1;</code></pre></div>`;

export const WEB_MD = '### Why\n\nPlain loud text with **weight**, an pixel, ![Our chart](/media/ok.png) and bad link.\n\n> Quoted\n\n```\nlet x = 1;\n```';

/** Markdown copied as text (a chat, a terminal, another editor). */
export const MARKDOWN_TEXT = '## Agenda\n\n- **Budget** review\n- [Doc](https://example.com/doc)\n\n1. one\n2. two';
