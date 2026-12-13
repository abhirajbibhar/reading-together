import db from './index.js';

// Demo book with a public PDF
const { rows } = db.query(
  `INSERT INTO books (title, author, description, pdf_url, page_count, is_public)
   SELECT $1, $2, $3, $4, $5, 1
   WHERE NOT EXISTS (SELECT 1 FROM books WHERE pdf_url = $4)
   RETURNING id`,
  [
    'Welcome to Reading Together',
    'The Platform',
    'A sample collaborative reading session. Replace the PDF URL with your own document.',
    'https://www.embedpdf.com/pdfs/welcome.pdf',
    5
  ]
);
console.log('Seeded demo book', rows[0]?.id || '(already exists)');
db.close();
