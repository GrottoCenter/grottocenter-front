# Document creation and editing

## Form layout

- Start with the document type. Creation presents a shortlist and the other
  available types. Editing shows the current type and a way to change it.
- Show fields for the selected type. Where files are supported, put file intake
  before details so uploaded files can provide metadata. Articles and issues
  start with their parent selector.
- Keep author and publication controls beside Details on wide screens and below
  Details on narrow screens. Keep Advanced metadata collapsed until opened or
  needed to correct a validation error. Focus the blocking field on submission.

## Articles and periodical issues

An article belongs to a specific issue of a periodical. An issue belongs to a
collection. Creation links from the parent preselect the appropriate document.

- For an issue, put the required collection selector before file intake and
  details. Show the collection icon even before a collection is selected.
- For an article, start with the required journal issue selector, with the issue
  icon visible throughout selection. Label the title field “Exact title of the
  article” and the description field “Article summary”. Use the same summary
  label in the AI suggestions.
- When creating an article, prefill its publication date from the selected
  issue at the same precision. Contributors can change or clear the date, and
  their choice survives a change of issue. “Add another article” uses the issue
  date again. Editing an existing article keeps its own date.
- Keep the optional printed page number or range below the issue. Put a short
  example in the Pages field label. Use those numbers in the bibliographic
  reference. The article page uses the first printed page and the issue’s
  configured offset to open the PDF at the article.
- Put the article’s optional upload directly below its pages. Wait until an
  issue is selected and its PDF status is known. When the issue has a PDF
  attachment or a direct PDF link, explain that the pages suffice and put the
  upload behind “Add additional files to the article”. Open it by default if
  the article already has files. When the issue has no PDF, show the upload
  directly. If issue details fail to load, allow direct upload for the selected
  issue. Use the standard desktop drop area and mobile button in either case.
  Keep the article’s existing files visible when the upload is hidden.
- Offer “Analyze with AI” next to Pages when the issue has a PDF and the article
  has valid page numbers. Use only the icon on mobile. Map printed pages with
  the issue PDF’s saved offset. Prefill the actual PDF pages and let the
  contributor correct them without changing the printed pages on the article.
  When no offset is recorded or it gives an invalid range, ask for the actual
  PDF pages in the confirmation dialog. Render only those pages into a
  temporary PDF in the browser and send that file to the analysis service. If
  extraction fails, stop before upload.
  Show suggestions in the standard review dialog. Do not attach the extract
  to the article.
- A new issue or an existing issue with a newly attached file can use its
  collection’s linked authorization and granted license when it has no sharing
  basis of its own. The authorization is shown once its license is resolved. A new
  article can inherit the issue’s recorded authorization and granted license.
  The contributor can choose other sharing conditions after attaching a file.
  If the lookup fails during creation without an attachment, the contributor
  can retry or explicitly continue without the inherited authorization. Adding
  a first attachment after continuing triggers the lookup again.
- In the article metadata, show the article’s own recorded license first.
  When the article uses the issue’s PDF, show “Issue license” as a fallback
  only if the license would appear in the issue’s own metadata. An issue shows
  its license when it has a license value and at least one attached file. The
  API’s default CC BY-SA on a file-free article with no recorded sharing basis
  does not count as an article license.
  A reference with neither a PDF source nor an attachment has no license to
  select.
- When a new article has attachments and uses the issue’s authorization, name
  the issue and link to the authorization so contributors can check its scope.
  For other attachments, leave the article’s license selector empty until the
  contributor chooses a license.

## Author and sharing

Use the same font size and weight for author and sharing questions. Align the
radio groups and their follow-up fields. Open sharing guidance from the help
icon beside the question or the sharing-basis selector. Keyboard and touch users
can open it, and Escape or an outside click closes it.

| State | Expected author and license controls |
| --- | --- |
| New document with a file | Ask who authored the work. “Me” credits the contributor and opens the license selector with CC BY-SA preselected, except for articles. “Another person or organization” shows the author fields and asks for the basis of sharing. |
| License written in the files | Require an explicit selection. Show the license description and the link to the full terms when available. |
| Recorded publication authorization | Search only authorization documents. Show the selected authorization, the license it grants, and its full terms when available. Resolve the license from the authorization and offer Retry if it cannot be resolved. |
| Existing document with files | Show the recorded sharing basis and license. A stored authorization can be replaced. The granted license comes from that authorization. Newly attached files use the same sharing conditions. |
| Document without files | Keep the author fields visible. Show the sharing options after a file is attached. A recorded or inherited authorization still shows its granted license. Saving a file-free edit preserves the stored license. |
| Collection | Offer an optional recorded authorization for new issues. Show its granted license when selected. |
| Authorization to publish | Show a required Granted license field in Details. This is the license the authorization itself grants. |

## Regression checks

Exercise article creation from a parent issue and from the generic entry point.
Check an issue with an attached PDF, a direct PDF link, and no PDF. Check that the
pages remain editable in each case and that existing article files stay visible.
For publication rights, exercise creation with and without an attachment, the two
third-party sharing paths, and an edit with a saved authorization.

- `Publication.test.jsx` covers the form and submission rules for licenses.
- `cypress/e2e/document-type-descriptions.cy.js` covers the form layout and type
  selection.
- `cypress/e2e/document-publication-authorization.cy.js` covers the browser
  interactions for authorization and licenses.
