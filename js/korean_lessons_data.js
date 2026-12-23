/* Cutesy Town - korean_lessons_data.js (the Korean School's units and words: DATA ONLY, no code to change)
   Change this file to reorder the units (move a whole { unit } block up or down), add words, or rewrite them.
   The Korean School (korean_lessons.js) builds its lessons from this list, and the Korean Phrase Booth (sayit.js) practices
   the words of the units she has reached.
   Each unit: id (never change it once she has played: her progress is kept by it), title, icon (an emoji), words, phrases.
   Each word: id, ko (Hangul), rom (romanization), en (English), pic (an emoji picture; '' = none, like a letter),
     also (other ways the phone may write what it heard, for the booth's mic), word (a CT.KO_WORDS id: the town has a recorded
     clip for it), say (what the voice reads, when it differs from ko: for a single letter), booth: false (not in the booth).
   A unit may set lessons (its own number of round bubbles; else LESSONS_PER_UNIT).
   Each phrase (for the build questions): tiles (the Korean pieces in order), rom, en, entiles (the English word tiles in order,
     for "What does this mean?"; a phrase without entiles is built from its Korean tiles, like the Hangul letters).
   NOT YET CHECKED by a Korean speaker, like the town's other Korean words. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};
  CT.KO_LESSONS = {
    LESSONS_PER_UNIT: 4,       // round bubbles on the path for each unit (the last one is a review of the whole unit)
    QUESTIONS: 8,              // questions in a lesson (a wrong one comes back once at the end)
    units: [
      { id: 'greet', title: 'Greetings', icon: '\u{1F44B}', lessons: 2, words: [
        { id: 'hello2', ko: '\uC548\uB155\uD558\uC138\uC694', rom: 'annyeonghaseyo', en: 'Hello', pic: '\u{1F60A}' },
        { id: 'thanks', ko: '\uAC10\uC0AC\uD569\uB2C8\uB2E4', rom: 'gamsahamnida', en: 'Thank you', pic: '\u{1F496}', word: 'thanks' },
        { id: 'yes', ko: '\uB124', rom: 'ne', en: 'Yes', pic: '\u{1F44D}', also: ['\uC608', '\uB0B4'] },
        { id: 'no', ko: '\uC544\uB2C8\uC694', rom: 'aniyo', en: 'No', pic: '\u{1F645}', also: ['\uC544\uB2C8\uC624', '\uC544\uB2C8\uC5D0\uC694'] },
        { id: 'bye', ko: '\uC548\uB155\uD788 \uAC00\uC138\uC694', rom: 'annyeonghi gaseyo', en: 'Goodbye', pic: '\u{1F64B}', also: ['\uC548\uB155\uD788 \uACC4\uC138\uC694'] }
      ], phrases: [
        { tiles: ['\uB124', '\uAC10\uC0AC\uD569\uB2C8\uB2E4'], rom: 'ne, gamsahamnida', en: 'Yes, thank you', entiles: ['Yes,', 'thank', 'you'] },
        { tiles: ['\uC548\uB155\uD788', '\uAC00\uC138\uC694'], rom: 'annyeonghi gaseyo', en: 'Goodbye', entiles: ['Goodbye'] }
      ] },
      { id: 'food', title: 'Food and drink', icon: '\u{1F35C}', words: [
        { id: 'jjigae', ko: '\uCC0C\uAC1C', rom: 'jjigae', en: 'Stew', pic: '\u{1F372}' },
        { id: 'mandu', ko: '\uB9CC\uB450', rom: 'mandu', en: 'Dumplings', pic: '\u{1F95F}' },
        { id: 'masinneun', ko: '\uB9DB\uC788\uB294', rom: 'masinneun', en: 'Delicious', pic: '\u{1F60B}', also: ['\uB9DB\uC788\uB2E4', '\uB9DB\uC788\uC5B4\uC694'] },
        { id: 'bread', ko: '\uBE75', rom: 'ppang', en: 'Bread', pic: '\u{1F35E}' },
        { id: 'coffee', ko: '\uCEE4\uD53C', rom: 'keopi', en: 'Coffee', pic: '\u2615', also: ['\uCF54\uD53C'] },
        { id: 'tea', ko: '\uCC28', rom: 'cha', en: 'Tea', pic: '\u{1F375}' },
        { id: 'water', ko: '\uBB3C', rom: 'mul', en: 'Water', pic: '\u{1F4A7}' },
        { id: 'rice', ko: '\uBC25', rom: 'bap', en: 'Rice', pic: '\u{1F35A}' },
        { id: 'kimchi', ko: '\uAE40\uCE58', rom: 'gimchi', en: 'Kimchi', pic: '\u{1F96C}' },
        { id: 'milk', ko: '\uC6B0\uC720', rom: 'uyu', en: 'Milk', pic: '\u{1F95B}' }
      ], phrases: [
        { tiles: ['\uB9DB\uC788\uB294', '\uB9CC\uB450'], rom: 'masinneun mandu', en: 'Delicious dumplings', entiles: ['Delicious', 'dumplings'] },
        { tiles: ['\uB9DB\uC788\uB294', '\uCC0C\uAC1C'], rom: 'masinneun jjigae', en: 'Delicious stew', entiles: ['Delicious', 'stew'] },
        { tiles: ['\uCEE4\uD53C', '\uC8FC\uC138\uC694'], rom: 'keopi juseyo', en: 'Coffee, please', entiles: ['Coffee,', 'please'] },
        { tiles: ['\uBB3C', '\uC8FC\uC138\uC694'], rom: 'mul juseyo', en: 'Water, please', entiles: ['Water,', 'please'] }
      ] },
      { id: 'hangul', title: 'Hangul basics', icon: '\uAC00', words: [
        { id: 'v_a', ko: '\u314F', rom: 'a', en: 'a (as in "ah")', pic: '', say: '\uC544', booth: false },
        { id: 'v_eo', ko: '\u3153', rom: 'eo', en: 'eo (as in "uh")', pic: '', say: '\uC5B4', booth: false },
        { id: 'v_o', ko: '\u3157', rom: 'o', en: 'o (as in "oh")', pic: '', say: '\uC624', booth: false },
        { id: 'v_u', ko: '\u315C', rom: 'u', en: 'u (as in "oo")', pic: '', say: '\uC6B0', booth: false },
        { id: 'v_i', ko: '\u3163', rom: 'i', en: 'i (as in "ee")', pic: '', say: '\uC774', booth: false },
        { id: 'c_g', ko: '\u3131', rom: 'g', en: 'g / k sound', pic: '', say: '\uAC00', booth: false },
        { id: 'c_n', ko: '\u3134', rom: 'n', en: 'n sound', pic: '', say: '\uB098', booth: false },
        { id: 'c_d', ko: '\u3137', rom: 'd', en: 'd / t sound', pic: '', say: '\uB2E4', booth: false },
        { id: 'c_m', ko: '\u3141', rom: 'm', en: 'm sound', pic: '', say: '\uB9C8', booth: false },
        { id: 'c_s', ko: '\u3145', rom: 's', en: 's sound', pic: '', say: '\uC0AC', booth: false }
      ], phrases: [
        { tiles: ['\u3134', '\u314F'], rom: 'na', en: 'na (me)' },
        { tiles: ['\u3145', '\u3157'], rom: 'so', en: 'so (cow)' },
        { tiles: ['\u3141', '\u315C'], rom: 'mu', en: 'mu (radish)' },
        { tiles: ['\u3131', '\u314F'], rom: 'ga', en: 'ga' }
      ] },
      { id: 'family', title: 'Family', icon: '\u{1F46A}', words: [
        { id: 'mom', ko: '\uC5C4\uB9C8', rom: 'eomma', en: 'Mom', pic: '\u{1F469}' },
        { id: 'dad', ko: '\uC544\uBE60', rom: 'appa', en: 'Dad', pic: '\u{1F468}' },
        { id: 'unni', ko: '\uC5B8\uB2C8', rom: 'eonni', en: 'Big sister (a girl says)', pic: '\u{1F467}' },
        { id: 'oppa', ko: '\uC624\uBE60', rom: 'oppa', en: 'Big brother (a girl says)', pic: '\u{1F466}' },
        { id: 'sibling', ko: '\uB3D9\uC0DD', rom: 'dongsaeng', en: 'Little brother or sister', pic: '\u{1F476}' },
        { id: 'grandma', ko: '\uD560\uBA38\uB2C8', rom: 'halmeoni', en: 'Grandma', pic: '\u{1F475}' },
        { id: 'grandpa', ko: '\uD560\uC544\uBC84\uC9C0', rom: 'harabeoji', en: 'Grandpa', pic: '\u{1F474}' },
        { id: 'family', ko: '\uAC00\uC871', rom: 'gajok', en: 'Family', pic: '\u{1F46A}' }
      ], phrases: [
        { tiles: ['\uC5C4\uB9C8', '\uC0AC\uB791\uD574\uC694'], rom: 'eomma, saranghaeyo', en: 'Mom, I love you', entiles: ['Mom,', 'I', 'love', 'you'] },
        { tiles: ['\uC544\uBE60', '\uACE0\uB9C8\uC6CC\uC694'], rom: 'appa, gomawoyo', en: 'Dad, thanks', entiles: ['Dad,', 'thanks'] },
        { tiles: ['\uC6B0\uB9AC', '\uAC00\uC871'], rom: 'uri gajok', en: 'Our family', entiles: ['Our', 'family'] }
      ] },
      { id: 'numbers', title: 'Numbers 1 to 10', icon: '\u{1F522}', words: [
        { id: 'n1', ko: '\uD558\uB098', rom: 'hana', en: 'One (counting)', pic: '1\uFE0F\u20E3', also: ['1', '\uC77C'] },
        { id: 'n2', ko: '\uB458', rom: 'dul', en: 'Two (counting)', pic: '2\uFE0F\u20E3', also: ['2', '\uC774', '\uB450'] },
        { id: 'n3', ko: '\uC14B', rom: 'set', en: 'Three (counting)', pic: '3\uFE0F\u20E3', also: ['3', '\uC0BC', '\uC138'] },
        { id: 'n4', ko: '\uB137', rom: 'net', en: 'Four (counting)', pic: '4\uFE0F\u20E3', also: ['4', '\uC0AC', '\uB124'] },
        { id: 'n5', ko: '\uB2E4\uC12F', rom: 'daseot', en: 'Five (counting)', pic: '5\uFE0F\u20E3', also: ['5', '\uC624'] },
        { id: 'n6', ko: '\uC5EC\uC12F', rom: 'yeoseot', en: 'Six (counting)', pic: '6\uFE0F\u20E3', also: ['6', '\uC721'] },
        { id: 'n7', ko: '\uC77C\uACF1', rom: 'ilgop', en: 'Seven (counting)', pic: '7\uFE0F\u20E3', also: ['7', '\uCE60'] },
        { id: 'n8', ko: '\uC5EC\uB35F', rom: 'yeodeol', en: 'Eight (counting)', pic: '8\uFE0F\u20E3', also: ['8', '\uD314', '\uC5EC\uB35C'] },
        { id: 'n9', ko: '\uC544\uD649', rom: 'ahop', en: 'Nine (counting)', pic: '9\uFE0F\u20E3', also: ['9', '\uAD6C'] },
        { id: 'n10', ko: '\uC5F4', rom: 'yeol', en: 'Ten (counting)', pic: '\u{1F51F}', also: ['10', '\uC2ED'] },
        { id: 's1', ko: '\uC77C', rom: 'il', en: 'One (number)', pic: '', also: ['1'] },
        { id: 's2', ko: '\uC774', rom: 'i', en: 'Two (number)', pic: '', also: ['2'] },
        { id: 's3', ko: '\uC0BC', rom: 'sam', en: 'Three (number)', pic: '', also: ['3'] },
        { id: 's4', ko: '\uC0AC', rom: 'sa', en: 'Four (number)', pic: '', also: ['4'] },
        { id: 's5', ko: '\uC624', rom: 'o', en: 'Five (number)', pic: '', also: ['5'] },
        { id: 's6', ko: '\uC721', rom: 'yuk', en: 'Six (number)', pic: '', also: ['6'] },
        { id: 's7', ko: '\uCE60', rom: 'chil', en: 'Seven (number)', pic: '', also: ['7'] },
        { id: 's8', ko: '\uD314', rom: 'pal', en: 'Eight (number)', pic: '', also: ['8'] },
        { id: 's9', ko: '\uAD6C', rom: 'gu', en: 'Nine (number)', pic: '', also: ['9'] },
        { id: 's10', ko: '\uC2ED', rom: 'sip', en: 'Ten (number)', pic: '', also: ['10'] }
      ], phrases: [
        { tiles: ['\uD558\uB098', '\uB458', '\uC14B'], rom: 'hana, dul, set', en: 'One, two, three (counting)' },
        { tiles: ['\uC77C', '\uC774', '\uC0BC'], rom: 'il, i, sam', en: 'One, two, three (numbers)' },
        { tiles: ['\uC0AC\uACFC', '\uD558\uB098'], rom: 'sagwa hana', en: 'One apple', entiles: ['One', 'apple'] }
      ] },
      { id: 'colors', title: 'Colors and sizes', icon: '\u{1F3A8}', words: [
        { id: 'red', ko: '\uBE68\uAC04\uC0C9', rom: 'ppalgansaek', en: 'Red', pic: '\u{1F534}', word: 'red', also: ['\uBE68\uAC15', '\uBE68\uAC04 \uC0C9'] },
        { id: 'blue', ko: '\uD30C\uB780\uC0C9', rom: 'paransaek', en: 'Blue', pic: '\u{1F535}', word: 'blue', also: ['\uD30C\uB791', '\uD30C\uB780 \uC0C9'] },
        { id: 'yellow', ko: '\uB178\uB780\uC0C9', rom: 'noransaek', en: 'Yellow', pic: '\u{1F7E1}', word: 'yellow', also: ['\uB178\uB791', '\uB178\uB780 \uC0C9'] },
        { id: 'green', ko: '\uCD08\uB85D\uC0C9', rom: 'choroksaek', en: 'Green', pic: '\u{1F7E2}', also: ['\uCD08\uB85D', '\uCD08\uB85D \uC0C9'] },
        { id: 'white', ko: '\uD558\uC580\uC0C9', rom: 'hayansaek', en: 'White', pic: '\u26AA', also: ['\uD558\uC591', '\uD770\uC0C9'] },
        { id: 'black', ko: '\uAC80\uC740\uC0C9', rom: 'geomeunsaek', en: 'Black', pic: '\u26AB', also: ['\uAC80\uC815', '\uAC80\uC740 \uC0C9'] },
        { id: 'purple', ko: '\uBCF4\uB77C\uC0C9', rom: 'borasaek', en: 'Purple', pic: '\u{1F7E3}', also: ['\uBCF4\uB77C', '\uBCF4\uB77C \uC0C9'] },
        { id: 'big', ko: '\uD06C\uB2E4', rom: 'keuda', en: 'Big', pic: '\u{1F418}', word: 'big', also: ['\uCEE4', '\uCEE4\uC694'] },
        { id: 'small', ko: '\uC791\uB2E4', rom: 'jakda', en: 'Small', pic: '\u{1F42D}', word: 'small', also: ['\uC791\uC544', '\uC791\uC544\uC694'] }
      ], phrases: [
        { tiles: ['\uBE68\uAC04', '\uC0AC\uACFC'], rom: 'ppalgan sagwa', en: 'A red apple', entiles: ['A', 'red', 'apple'] },
        { tiles: ['\uD30C\uB780', '\uD558\uB298'], rom: 'paran haneul', en: 'The blue sky', entiles: ['The', 'blue', 'sky'] },
        { tiles: ['\uB178\uB780', '\uAF43'], rom: 'noran kkot', en: 'A yellow flower', entiles: ['A', 'yellow', 'flower'] }
      ] },
      { id: 'animals', title: 'Animals', icon: '\u{1F431}', words: [
        { id: 'cat', ko: '\uACE0\uC591\uC774', rom: 'goyangi', en: 'Cat', pic: '\u{1F431}' },
        { id: 'puppy', ko: '\uAC15\uC544\uC9C0', rom: 'gangaji', en: 'Puppy', pic: '\u{1F436}' },
        { id: 'rabbit', ko: '\uD1A0\uB07C', rom: 'tokki', en: 'Rabbit', pic: '\u{1F430}' },
        { id: 'bear', ko: '\uACF0', rom: 'gom', en: 'Bear', pic: '\u{1F43B}' },
        { id: 'bird', ko: '\uC0C8', rom: 'sae', en: 'Bird', pic: '\u{1F426}' },
        { id: 'fish', ko: '\uBB3C\uACE0\uAE30', rom: 'mulgogi', en: 'Fish', pic: '\u{1F41F}' },
        { id: 'tiger', ko: '\uD638\uB791\uC774', rom: 'horangi', en: 'Tiger', pic: '\u{1F42F}' },
        { id: 'flower', ko: '\uAF43', rom: 'kkot', en: 'Flower', pic: '\u{1F338}', word: 'flower', also: ['\uAF3F', '\uAF33'] },
        { id: 'star', ko: '\uBCC4', rom: 'byeol', en: 'Star', pic: '\u2B50', word: 'star' }
      ], phrases: [
        { tiles: ['\uADC0\uC5EC\uC6B4', '\uACE0\uC591\uC774'], rom: 'gwiyeoun goyangi', en: 'A cute cat', entiles: ['A', 'cute', 'cat'] },
        { tiles: ['\uD070', '\uACF0'], rom: 'keun gom', en: 'A big bear', entiles: ['A', 'big', 'bear'] },
        { tiles: ['\uC791\uC740', '\uC0C8'], rom: 'jageun sae', en: 'A small bird', entiles: ['A', 'small', 'bird'] }
      ] },
      { id: 'travel', title: 'At the airport', icon: '\u2708\uFE0F', words: [
        { id: 'plane', ko: '\uBE44\uD589\uAE30', rom: 'bihaenggi', en: 'Airplane', pic: '\u2708\uFE0F' },
        { id: 'bag', ko: '\uAC00\uBC29', rom: 'gabang', en: 'Bag', pic: '\u{1F392}', word: 'bag' },
        { id: 'passport', ko: '\uC5EC\uAD8C', rom: 'yeogwon', en: 'Passport', pic: '\u{1F6C2}' },
        { id: 'airport', ko: '\uACF5\uD56D', rom: 'gonghang', en: 'Airport', pic: '\u{1F6EB}' },
        { id: 'ticket', ko: '\uD45C', rom: 'pyo', en: 'Ticket', pic: '\u{1F3AB}' },
        { id: 'toilet', ko: '\uD654\uC7A5\uC2E4', rom: 'hwajangsil', en: 'Bathroom', pic: '\u{1F6BB}' },
        { id: 'howmuch', ko: '\uC5BC\uB9C8\uC608\uC694', rom: 'eolmayeyo?', en: 'How much is it?', pic: '\u{1F4B0}', also: ['\uC5BC\uB9C8\uC5D0\uC694'] },
        { id: 'where', ko: '\uC5B4\uB514\uC608\uC694', rom: 'eodiyeyo?', en: 'Where is it?', pic: '\u{1F5FA}\uFE0F', also: ['\uC5B4\uB514\uC5D0\uC694'] },
        { id: 'bathroom', ko: '\uD654\uC7A5\uC2E4\uC774 \uC5B4\uB514\uC608\uC694', rom: 'hwajangsiri eodiyeyo?', en: 'Where is the bathroom?', pic: '\u{1F6BD}', also: ['\uD654\uC7A5\uC2E4 \uC5B4\uB514\uC608\uC694', '\uD654\uC7A5\uC2E4\uC774 \uC5B4\uB514\uC5D0\uC694'] }
      ], phrases: [
        { tiles: ['\uD654\uC7A5\uC2E4\uC774', '\uC5B4\uB514\uC608\uC694'], rom: 'hwajangsiri eodiyeyo?', en: 'Where is the bathroom?', entiles: ['Where', 'is', 'the', 'bathroom?'] },
        { tiles: ['\uACF5\uD56D\uC774', '\uC5B4\uB514\uC608\uC694'], rom: 'gonghangi eodiyeyo?', en: 'Where is the airport?', entiles: ['Where', 'is', 'the', 'airport?'] },
        { tiles: ['\uC774\uAC70', '\uC5BC\uB9C8\uC608\uC694'], rom: 'igeo eolmayeyo?', en: 'How much is this?', entiles: ['How', 'much', 'is', 'this?'] }
      ] }
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
