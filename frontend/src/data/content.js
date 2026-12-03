// Page content shared by several pages. Replace with API calls to the Django REST API later.
// Placeholders such as £[price] and [X] are filled in by the client.

// Repair problems shown in the hero form. "Other" lets the user type their own.
export const OTHER = 'Other'
export const issues = [
  'Cracked screen',
  'Battery drains fast',
  'Not charging',
  'Camera issue',
  'Back glass broken',
  'Water damage',
  'Not sure – free check',
  OTHER,
]

export const steps = [
  { n: '01', title: 'Book your repair', text: 'Choose your device and repair, see the price and pick a time that suits you.' },
  { n: '02', title: 'We fix it at your door', text: 'A technician comes to your home, office or café and repairs it in front of you.' },
  { n: '03', title: 'Test it, then pay', text: 'Check everything works. You pay once you’re happy — and nothing if we can’t fix it.' },
]

export const faqs = [
  {
    q: 'How long does a repair take?',
    a: 'Most screen and battery repairs are finished in one visit. If a job needs more time, we tell you before we start.',
  },
  {
    q: 'Do I pay before or after the repair?',
    a: 'After. You pay once the repair is done and you have checked that your phone works. Your price is agreed with you before any work begins.',
  },
  {
    q: 'Is there a warranty?',
    a: 'Yes. Every repair comes with a warranty covering the replacement part and the work.',
  },
  {
    q: 'Do you use original parts?',
    a: 'No. We use quality replacement parts sourced locally, and we test each one before fitting. That keeps repairs affordable. We will always tell you what part is going in.',
  },
  {
    q: 'What if you can’t fix my phone?',
    a: 'If we can’t fix it, you don’t pay for the repair. Diagnosis is free.',
  },
  {
    q: 'Is my data safe?',
    a: 'Yes. Most repairs do not touch your data. We never ask for your passwords, and you can watch the repair happen.',
  },
  {
    q: 'Which areas do you cover?',
    a: 'We visit Manchester and nearby areas such as Salford, Stockport, Sale and Altrincham. See the full list on our Areas page or message us.',
  },
  {
    q: 'Do you have a shop I can visit?',
    a: 'No. We don’t have a shop. We come to you, so there are no queues and no travelling.',
  },
]

// What a problem not in the list can be — used by the "Other" option
export const contactTopics = [
  'A price for a repair',
  'Booking a repair',
  'My existing repair',
  'Accessories order',
  'Warranty',
  OTHER,
]
