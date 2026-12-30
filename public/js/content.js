// Every line in the film. One short phrase per scene.
export const TEXT = {
  entrance: 'Something beautiful is about to happen...',
  greeting: n => [`Hey ${n}!`, 'Ready for a little happiness?'],
  funny: ['New year, same you.', 'Hopefully with better decisions. 😂'],
  envelope: n => [`${n},\n2027 is`, 'YOUR year! ✨'],
  countdown: ['until midnight in Bangladesh', 'Why wait? 😉'],
  fireworks: ['HAPPY NEW YEAR', '2027!'],
  final: ['More laughter.', 'More adventures.', 'More beautiful moments. ❤️'],
};
export const GIFT = {
  open: n => `Hey ${n}! 👀`, tease: 'Someone has a little surprise for you...', envelope: ["You've received a little", 'New Year gift.'], sign: n => `With love, ${n} ❤️`, back: 'Want to spread the happiness to someone else? ❤️', again: 'Send a Wish to Someone Else',
  share: (n, url) => `Hey ${n}! I made a little New Year surprise for you. Open this ❤️\n${url}`,
};
// After someone has made a wish and closed the wish page.
export const ENDING = {
  thanks: shared => shared ? 'You just made someone smile. ❤️' : "You're about to make someone smile. ❤️",
  bye: isNew => isNew ? 'Welcome to 2027,' : 'See you in 2027,', by: 'Made with love, KS',
};
