# مرجع الكلام المصري — Egyptian speech reference

ما اتطبّقش في اللعبة غير اللي مكتوب هنا. المصادر اللي اتقرأت فعلًا، واللي اتغير في الكود بسببها.

## Sources read

1. Marmorstein, M. (2016). *Getting to the point: The discourse marker yaʕni (lit. "it means") in unplanned
   discourse in Cairene Arabic*. Journal of Pragmatics 96: 60–79. doi:10.1016/j.pragma.2016.03.004
   — Read: abstract and framing. Core claim: يعمي/يعني marks the speaker's cognitive effort to get to the point;
   three functions (stating the point, elaborating, stressing), foreground vs background device.

2. Hussein, M. (2016). *Propositional and non-propositional functions of /Keda/ in the language of Egyptian film*.
   MA thesis, American University in Cairo. fount.aucegypt.edu/etds/369
   — Read: abstract and table of contents. Claim used: كده outside the clause behaves like "just / like / sort of /
   kind of", i.e. a vagueness marker, in a corpus of Egyptian film dialogue.

3. *Address Forms in Egyptian Literature*. The Arabist: Budapest Studies in Arabic, 1998. doi:10.58513/arabist.1998.19-20.10
   — Read: abstract. Claim used: address forms track social hierarchy; some forms devalue over time and are
   replaced by others considered more respectable.

4. White, M. (2019). *Verb Usage in Egyptian Movies, Serials, and Blogs: A Case for Register Variation*.
   MA thesis, Brigham Young University.
   — Read: abstract. Claim used: Egyptian Arabic has measurable register variation, and film/serial dialogue is a
   valid corpus for the colloquial register (supports using drama as a model, not as decoration).

## What changed in the generator because of it

- **Address forms follow hierarchy, not region** (`D.address`, `D.peerAddress`). A stranger with authority is
  addressed up: يا بيه / يا باشا / حضرتك / يا ابني from an older man. يا معلم is kept for a tradesman addressing a
  peer, never for the investigator. (Source 3.)
- **يعني is placed where the speaker is composing** — at the first statement of an alibi, not sprayed at random;
  and only every other turn, so it reads as formulation rather than a verbal tic. (Source 1.)
- **كده is used as vagueness when precision costs the speaker** — a suspect asked where the missing thing was
  answers with a vague tail instead of a clean denial. (Source 2.)
- **Cornered speakers repair their own words before conceding** (`D.cornered`): "استنى استنى… أنا قلت كده؟" /
  "يمكن قلت، بس مش قصدي" — then the shifted story, then an oath (والنبي / والنبي العظيم). This replaced the old
  version where the lie simply changed with no interactional trace.
- **Evasion has strategies, not silence** (`D.evasion`): answer another question, invoke God and fate, defend
  reputation, hand it to a third party, offer hospitality — chosen by register.
- **Roles are gender-consistent**: بواب / صبي / سواق / صنايعي are cast male, سكرتيرة / مساعدة / عاملة female, so a
  woman is never given a man's line ("أنا أصغر واحد هنا").

## Before / after (real output, same seed family)

Before (old composition):
> أنا كنت في المغسلة بستلم هدوم، الساعة ١:١٠ بعد الضهر. مش فاهم ليه بتسألني أنا بالذات.

After (first answer):
> يعني أنا كنت في المغسلة بستلم هدوم، الساعة ١:١٠ بعد الضهر. مش فاهم ليه بتسألني أنا بالذات.

After (pressed a third time on the same point):
> أنا قلت المغسلة؟ يمكن قلت، بس مش قصدي. طيب… أنا عدّيت على ورشة نجارة بس مادخلتش، وقفت على الباب دقيقتين
> وخلاص. والنبي العظيم.

## What this is not

Not a corpus study. I did not count frequencies, and I did not read the full theses — abstracts, framing and the
tables of contents. Anything beyond the four claims above is not sourced and is not in the game.
