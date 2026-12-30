// Every line in the film. One short phrase per scene.
export const TEXT = {
  entrance: 'Something beautiful is about to happen...',
  greeting: n => [`Hey ${n}!`, 'Ready for a little happiness?'],
  funny: ['New year, same you.', 'Hopefully with better decisions. 😂'],
  envelope: n => [`Hey ${n}!\n2027 is`, 'YOUR year! ✨'],
  countdown: ['until midnight in Bangladesh', 'Why wait? 😉'],
  fireworks: ['HAPPY NEW YEAR', '2027!'],
  final: ['More laughter.', 'More adventures.', 'More beautiful moments. ❤️'],
};
export const GIFT = {
  open: n => `Hey ${n}! 👀`, tease: 'Someone has a little surprise for you...', envelope: ["You've received a little", 'New Year gift.'], sign: n => `With love, ${n} ❤️`, back: 'Want to spread the happiness to someone else? ❤️', again: 'Send a Wish to Someone Else',
  share: (n, url) => `Hey ${n}! I made a little New Year surprise for you. Open this ❤️\n${url}`,
};
