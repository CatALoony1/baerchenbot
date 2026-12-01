const fs = require('fs');
const path = require('path');
const {
  createQuote,
  createQuoteFromImage,
} = require('../src/utils/quoteGenerator');

async function main() {
  let buffer = await createQuote({
    quoteNumber: 1,
    avatarURL: 'https://s3-symbol-logo.tradingview.com/alphabet--600.png',
    quote:
      'ashfhsdghsdgfsdfhsudfzsidufgsdkjfhsd ugsdufhsoi\n sdhfsijdhgfsuzidf8usdgzsodi0gedifrozgtz 👨‍🦱👌🎶😨👽🐻',
    author: 'testname',
  });
  buffer = await createQuoteFromImage({
    quoteNumber: 1,
    imageURL:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRaiPQQJoGbccBkvmEQQdCmOlOtCP03gJrzpbBro9PbXkEpHTGRKS8OQ6Y&s=10',
    username: 'Penis',
  });

  const outputPath = path.join(__dirname, 'quote-test.png');
  fs.writeFileSync(outputPath, buffer);
  console.log('Saved quote to:', outputPath);
}

main();
