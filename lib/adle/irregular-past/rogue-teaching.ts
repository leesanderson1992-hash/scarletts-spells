import type { TeachingPageConfig } from '@/components/adle/first-impression/teaching-pages';

/** Owner-authored reading examples, not additional Dictionary targets or word facts.
 * Frozen into teaching_content and each newly issued lesson. No speech is inferred
 * from these strings; target/practice audio still uses published selected senses. */
export const ROGUE_VERB_READING_PAGES: readonly TeachingPageConfig[] = [
  {
    id: 'rogue-verbs-time-v1', type: 'teaching', rogueVerbLayout: 'time',
    title: "Transforming verbs: Let’s travel through time!",
    paragraphs: [
      'Verbs tell us what someone or something **does** or **is**.',
      'We can transform a verb to show **when** something happens. This is called changing its **tense**.',
    ],
    sections: [{
      heading: 'The same action. A different time.', paragraphs: [],
      comparison: {
        columns: ['Present · now or regularly', 'Past · before now'],
        rows: [
          ['I **walk** to the park.', 'Yesterday I **walked** to the park.'],
          ['I **play** football.', 'Yesterday I **played** football.'],
          ['I **run** around the garden.', 'Yesterday I **ran** around the garden.'],
          ['I **eat** an apple.', 'Yesterday I **ate** an apple.'],
        ],
      },
    }],
    callout: 'But wait! Some verbs added **-ed**, whilst others changed their spelling. It looks like we have some **rule breakers** on our hands!',
  },
  {
    id: 'rogue-verbs-meet-v1', type: 'teaching', rogueVerbLayout: 'rogues',
    title: 'Meet the Rogue Verbs!',
    paragraphs: ['Most verbs follow our spelling rules in the past tense. But some rebels take a different path!'],
    sections: [
      { heading: 'Regular verbs', paragraphs: ['The rule followers'], comparison: {
        columns: ['Base verb', 'Past tense'], rows: [['walk', 'walk**ed**'], ['jump', 'jump**ed**'], ['play', 'play**ed**'], ['help', 'help**ed**']],
      } },
      { heading: 'Irregular verbs', paragraphs: ['The rule breakers'], comparison: {
        columns: ['Base verb', 'Past tense'], rows: [['run', '**ran**'], ['swim', '**swam**'], ['go', '**went**'], ['buy', '**bought**']],
      } },
    ],
    callout: 'We call them **irregular verbs** because they form their past tense in different ways instead of following the usual **-ed** spelling rules.',
  },
  {
    id: 'rogue-verbs-history-v1', type: 'teaching', rogueVerbLayout: 'history',
    title: 'Why did they go rogue?',
    paragraphs: ['Let’s travel back in time! These verbs have a story to tell.'],
    sections: [
      { heading: 'Over 1,000 years ago', paragraphs: ['People speaking English used several different ways to form the past tense.'] },
      { heading: 'English kept changing', paragraphs: ['Adding **-ed** became the most common pattern. Many old, frequently used verbs kept older ways of forming the past tense.'] },
      { heading: 'Still here today!', paragraphs: ['They are like **living fossils** of the English language: clues to its history.'] },
      { heading: 'Did you know? A borrowed past!', paragraphs: ['**Wend** meant to travel or make your way somewhere. **Went** was once its past form. Later, **go** borrowed **went**!'], comparison: {
        columns: ['An older pair', 'The pair we use today'], rows: [['wend → **went**', 'go → **went**']],
      } },
    ],
    callout: 'Perhaps the Rogue Verbs aren’t naughty after all. They’re just sticking to **old traditions**!',
  },
  {
    id: 'rogue-verbs-patterns-v1', type: 'teaching', rogueVerbLayout: 'patterns',
    title: 'Discover their secret patterns!',
    paragraphs: ['The Rogue Verbs may seem unpredictable, but many belong to groups that behave in similar ways.'],
    sections: [
      { heading: 'The Vowel Swappers', paragraphs: ['They change a vowel inside the word.'], comparison: {
        columns: ['Base verb', 'Past tense'], rows: [['s**i**ng', 's**a**ng'], ['dr**i**nk', 'dr**a**nk'], ['sw**i**m', 'sw**a**m']],
      } },
      { heading: 'The Ending Changers', paragraphs: ['Their spelling changes; many end in t or d.'], comparison: {
        columns: ['Base verb', 'Past tense'], rows: [['sleep', 'slep**t**'], ['keep', 'kep**t**'], ['send', 'sen**t**'], ['feed', 'fe**d**']],
      } },
      { heading: 'The Stubborn Ones', paragraphs: ['Their spelling stays exactly the same!'], comparison: {
        columns: ['Base verb', 'Past tense'], rows: [['cut', '**cut**'], ['put', '**put**'], ['hit', '**hit**']],
      } },
      { heading: 'The Shape-Shifters', paragraphs: ['They transform in their own special ways.'], comparison: {
        columns: ['Base verb', 'Past tense'], rows: [['go', '**went**'], ['do', '**did**'], ['buy', '**bought**'], ['think', '**thought**']],
      } },
    ],
    callout: '**Top tip:** Say a “yesterday” sentence before you spell the verb. Listen for changes and look for familiar patterns. **Don’t automatically add -ed!**',
    subtitle: 'These group names are memory clues, not rules that work for every verb.',
  },
];
