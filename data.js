/* SpeakFlow OPIc — question bank, model answers (grade-tiered), templates.
 * No external dependencies. Model answers are cumulative:
 *   m12 = IM1·IM2 base, m3 = added for IM3, mih = added for IH, mal = added for AL
 */
(function (global) {
  "use strict";

  var GRADES = [
    { id: "IM1·IM2", main: "IM1·IM2", sub: "4급 안정권", aria: "IM1, IM2 안정권" },
    { id: "IM3", main: "IM3", sub: "목표", aria: "IM3" },
    { id: "IH", main: "IH", sub: "도전", aria: "IH" },
    { id: "AL", main: "AL", sub: "최고", aria: "AL" }
  ];
  var DEFAULT_GRADE = "IM1·IM2";

  var SURVEY_SCHEMA = [
    {
      id: "job", label: "직업", single: true, hint: "하나만 선택",
      options: [
        { id: "dev", label: "개발자·직장인" },
        { id: "office", label: "사무직" },
        { id: "student", label: "학생" },
        { id: "biz", label: "자영업" },
        { id: "house", label: "주부" }
      ]
    },
    {
      id: "leisure", label: "여가", single: false, hint: "여러 개 선택",
      options: [
        { id: "cafe", label: "카페" },
        { id: "movie", label: "영화·TV" },
        { id: "music", label: "음악" },
        { id: "reading", label: "독서" },
        { id: "cooking", label: "요리" },
        { id: "game", label: "게임" }
      ]
    },
    {
      id: "sport", label: "스포츠·취미", single: false, hint: "여러 개 선택",
      options: [
        { id: "golf", label: "골프" },
        { id: "health", label: "헬스" },
        { id: "walk", label: "산책·등산" },
        { id: "running", label: "러닝" },
        { id: "swim", label: "수영" }
      ]
    },
    {
      id: "travel", label: "휴가", single: false, hint: "여러 개 선택",
      options: [
        { id: "abroad", label: "해외여행" },
        { id: "domestic", label: "국내여행" },
        { id: "camping", label: "캠핑" },
        { id: "drive", label: "드라이브" },
        { id: "rest", label: "집에서 휴식" }
      ]
    }
  ];

  var DEFAULT_SURVEY = {
    job: "dev",
    leisure: ["cafe", "movie"],
    sport: ["golf", "health"],
    travel: ["abroad", "domestic"]
  };

  var INTRO = {
    id: "intro-1", kind: "intro", no: "1번", typeLabel: "자기소개", shortKo: "1분 자기소개",
    en: "Tell me a little about yourself. You have 60 seconds.",
    ko: "이름, 사는 곳, 하는 일을 중심으로 1분 자기소개를 해 보세요.",
    expect: "present", sec: [60, 90],
    starters: [
      "My name is ... and I live in ... .",
      "I work as a ... / I am a ... .",
      "In my free time, I like ... ."
    ],
    tips: [
      "My name is Seongmin Kim and I live in Seoul with my family.",
      "I work as a software developer at a company in Seoul.",
      "In my free time, I enjoy playing golf and spending time with my family."
    ],
    model: {
      m12: "Hello, my name is Seongmin Kim. I live in Seoul with my wife and my baby. I work as a software developer at a company.",
      m3: "I usually work on the company's internal systems, so I spend a lot of time in front of a computer. In my free time, I play golf with my friends and study at an online university.",
      mih: "I'm a pretty busy person, but I try to keep a good balance between work and my family. These days, I'm really enjoying watching my baby grow.",
      mal: "If I had to describe myself in one word, I'd say I'm a family person who loves a good challenge. I always look forward to my weekends because that's when I can hit the golf course and recharge."
    }
  };

  var COMBO_TOPICS = [
    {
      id: "cafe", emoji: "☕", name: "카페", tags: ["cafe", "cooking"],
      questions: [
        {
          id: "cafe-1", kind: "combo", typeLabel: "묘사",
          en: "Describe your favorite café. What does it look like, and why do you like going there?",
          ko: "자주 가는 카페의 모습과 좋아하는 이유를 묘사해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["My favorite café is ... near ... .", "It has ... and ... .", "I like it because ... ."],
          tips: ["My favorite café is a small place near my office.", "It has big windows and warm lights.", "I like it because the coffee is really good and the staff are friendly."],
          model: {
            m12: "My favorite café is a small place near my office. It has big windows and warm lights. I like it because the coffee is really good and the staff are friendly.",
            m3: "The interior is simple and cozy, so it's a great place to sit and relax. I usually order an Americano and sometimes a piece of cake.",
            mih: "What I like most about this café is the quiet atmosphere. It's not too crowded in the morning, so I can enjoy my coffee slowly before I start work.",
            mal: "Honestly, it's my little hideout from a busy day. As soon as I step inside, the smell of fresh coffee helps me forget all my stress."
          }
        },
        {
          id: "cafe-2", kind: "combo", typeLabel: "습관",
          en: "How often do you go to cafés, and what do you usually order there?",
          ko: "얼마나 자주 카페에 가는지, 보통 무엇을 주문하는지 말해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["I go to cafés ... (about three times a week).", "I usually order ... .", "On weekends, I sometimes ... ."],
          tips: ["I go to cafés about three times a week.", "I usually order an iced Americano.", "I sometimes meet my friends there on weekends."],
          model: {
            m12: "I go to cafés about three times a week. I usually order an iced Americano. On weekends, I sometimes go with my wife.",
            m3: "In the morning, I often grab a takeout coffee on my way to work. On weekends, I like to sit down and enjoy a latte with a piece of cake.",
            mih: "I'd say I'm a real coffee lover, so I stop by a café almost every day. It's not just about the coffee for me; it's also a nice way to take a short break.",
            mal: "Whenever I'm in a café, I always try something new on the menu. You could say coffee is a small daily pleasure I never get tired of."
          }
        },
        {
          id: "cafe-3", kind: "combo", typeLabel: "경험",
          en: "Tell me about a memorable time you went to a café.",
          ko: "카페에 갔던 기억에 남는 경험을 이야기해 보세요.",
          expect: "past", sec: [60, 90],
          starters: ["Last ..., I went to ... with ... .", "The café was ... and ... .", "It was really ... because ... ."],
          tips: ["Last winter, I visited a small café near the beach.", "The view was amazing, and we stayed there for two hours.", "It was a special day with my wife."],
          model: {
            m12: "Last winter, I went to a café near the beach with my wife. The view was amazing. We stayed there for about two hours and talked a lot.",
            m3: "I ordered a hot chocolate and a piece of cheesecake. It was cold outside, but the café was warm and cozy, so we really enjoyed it.",
            mih: "What made it so memorable was the peaceful atmosphere. We just sat by the window and watched the sunset over the sea, and it was a perfect afternoon.",
            mal: "To be honest, that little café turned an ordinary weekend into a trip I still remember. I'd love to go back there whenever I get the chance."
          }
        }
      ]
    },
    {
      id: "work", emoji: "💼", name: "회사·업무", tags: ["dev", "office", "student", "biz", "house"],
      questions: [
        {
          id: "work-1", kind: "combo", typeLabel: "묘사",
          en: "Describe your company or workplace. What do you do there?",
          ko: "직장과 하는 일을 묘사해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["I work at ... in ... .", "I am a ... and I usually ... .", "My office is ... ."],
          tips: ["I work at a company in Seoul as a software developer.", "My team develops internal systems for the company.", "I spend most of my day writing code and fixing problems."],
          model: {
            m12: "I work at a company in Seoul. I'm a software developer, so I write code and fix problems. My office is clean and quiet.",
            m3: "My team develops internal systems for the company. I usually work at my desk with a computer, and sometimes I have meetings with my coworkers.",
            mih: "The atmosphere at my office is pretty relaxed, although our schedule can get busy at times. I really enjoy working with my team because we help each other a lot.",
            mal: "What I like most about my workplace is that there's always something new to learn. It keeps me on my toes, and I never feel bored at work."
          }
        },
        {
          id: "work-2", kind: "combo", typeLabel: "습관",
          en: "What is a typical workday like for you?",
          ko: "평소 출근부터 퇴근까지의 하루를 말해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["I usually get to work at ... .", "First, I ... and then I ... .", "I leave the office at ... ."],
          tips: ["I usually get to the office around nine in the morning.", "First, I check my emails and start working on my tasks.", "I have lunch with my coworkers at noon."],
          model: {
            m12: "I usually get to the office around nine. First, I check my emails and start my work. I have lunch with my coworkers at noon. I go home around six.",
            m3: "In the morning, I usually have a short meeting with my team to talk about our work for the day. After lunch, I focus on writing code, and I sometimes fix problems that come up.",
            mih: "My mornings are usually pretty busy, so I try to plan my tasks the night before. That way, I can focus on the most important work first and leave the office on time.",
            mal: "By the end of the day, I'm always ready to head home to my family. I guess my workday is quite ordinary, but I feel proud when my team finishes a big project."
          }
        },
        {
          id: "work-3", kind: "combo", typeLabel: "경험",
          en: "Tell me about a memorable experience at work.",
          ko: "회사에서 기억에 남는 경험을 이야기해 보세요.",
          expect: "past", sec: [60, 90],
          starters: ["Last ..., my team ... .", "It was hard because ... .", "I felt really ... after ... ."],
          tips: ["Last year, my team finished a big project together.", "We had a hard time at first, but we worked well as a team.", "My boss thanked us, and I felt proud."],
          model: {
            m12: "Last year, my team finished a big project. It was very hard, but we worked together. My boss thanked us, and I felt very proud.",
            m3: "At first, we had a lot of problems with the system. However, we had many meetings and shared ideas, so we could solve them one by one.",
            mih: "The project took about three months, and there were times when I felt stressed. Still, it was a great experience because I learned how to work with my team better.",
            mal: "Looking back, it was a turning point for me. Being part of that project gave me a lot of confidence, and it made me a stronger developer."
          }
        }
      ]
    },
    {
      id: "golf", emoji: "⛳", name: "골프 라운딩", tags: ["golf"],
      questions: [
        {
          id: "golf-1", kind: "combo", typeLabel: "묘사",
          en: "Describe the golf course you usually play at. What is it like?",
          ko: "자주 치는 골프장의 분위기와 특징을 묘사해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["I usually play golf at ... .", "It is near ... and it has ... .", "The view is really ... ."],
          tips: ["I usually play at a golf course about an hour from Seoul.", "It is surrounded by mountains and has a great view.", "The course is not too difficult, so I enjoy playing there."],
          model: {
            m12: "I usually play golf at a course near Seoul. It is surrounded by green mountains. The view is really beautiful. The course is not too hard, so I enjoy it.",
            m3: "The fairways are wide and well maintained, and the greens are pretty fast. There is also a nice clubhouse where I can have lunch after the round.",
            mih: "What I like about this course is that it's quite peaceful, even on weekends. It's a great place to get away from the busy city and enjoy some fresh air.",
            mal: "Honestly, I never get tired of it. Every hole has its own charm, so I always feel excited when I step onto the first tee."
          }
        },
        {
          id: "golf-2", kind: "combo", typeLabel: "습관",
          en: "How often do you play golf, and what do you usually do on a round?",
          ko: "얼마나 자주 골프를 치는지, 라운딩 때 보통 무엇을 하는지 말해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["I play golf ... (about once a week).", "Before the round, I usually ... .", "After the round, we ... ."],
          tips: ["I play golf with my friends about once a week.", "Before the round, we usually practice putting for ten minutes.", "After the round, we often have lunch and talk about our shots."],
          model: {
            m12: "I play golf with my friends about once a week. Before the round, I practice putting for ten minutes. After the round, we usually eat lunch together.",
            m3: "On a round, we start early in the morning to avoid the crowds. We usually talk about our work and our lives while we walk from hole to hole.",
            mih: "I think the best part of a round is spending time outside with good company. Even when my shots aren't great, I always come home feeling refreshed.",
            mal: "If I had more free time, I'd play every single day. For now, I try to make the most of every round and enjoy the little moments on the course."
          }
        },
        {
          id: "golf-3", kind: "combo", typeLabel: "경험",
          en: "Tell me about a memorable round of golf you played.",
          ko: "기억에 남는 골프 라운딩 경험을 이야기해 보세요.",
          expect: "past", sec: [60, 90],
          starters: ["Last ..., I played golf with ... .", "The weather was ... .", "I felt really ... because ... ."],
          tips: ["Last month, I played golf with my friends on a sunny day.", "I hit a good shot on a difficult hole.", "We laughed a lot and had a great time."],
          model: {
            m12: "Last month, I played golf with my friends. The weather was very sunny. I made a good shot on a hard hole. We were all very happy.",
            m3: "It was a beautiful morning, and the course was in great condition. Although I made some mistakes, I played better than usual and got a good score.",
            mih: "What made that day special was that my friends and I laughed the whole time. We didn't care about the score much, and it was just a really relaxing day.",
            mal: "To be honest, it was one of the best rounds of my life. I still remember the feeling of that perfect shot, and it keeps me wanting to go back for more."
          }
        }
      ]
    },
    {
      id: "home", emoji: "🏠", name: "집·동네", tags: ["rest"],
      questions: [
        {
          id: "home-1", kind: "combo", typeLabel: "묘사",
          en: "Describe your neighborhood. What is it like to live there?",
          ko: "사는 동네의 분위기와 특징을 묘사해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["I live in ... in ... .", "Near my home, there is ... .", "It is ... and ..., so I like it."],
          tips: ["I live in an apartment complex in Seoul.", "There is a park and many cafés near my home.", "It is quiet and safe, so it is good for my family."],
          model: {
            m12: "I live in an apartment in Seoul. There is a nice park near my home. There are also many small cafés. It is quiet and safe, so I like it here.",
            m3: "The streets are clean and there are many trees, so it's nice to take a walk in the evening. Also, there is a subway station nearby, so it's easy to get around.",
            mih: "What I like most about my neighborhood is that it's convenient and family-friendly. There are good schools and markets, so everything I need is close by.",
            mal: "I've lived here for several years now, and I still enjoy every walk in the neighborhood. It really feels like home to me."
          }
        },
        {
          id: "home-2", kind: "combo", typeLabel: "습관",
          en: "What do you usually do on weekends around your home?",
          ko: "주말에 집 근처에서 보통 무엇을 하는지 말해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["On weekends, I usually ... .", "In the morning, I ... .", "In the evening, I ... ."],
          tips: ["On weekends, I usually take a walk in the park with my family.", "I sometimes go to a café near my home.", "In the evening, I rest at home and watch TV."],
          model: {
            m12: "On weekends, I usually take a walk in the park with my wife and baby. I sometimes go to a café near my home. In the evening, I rest at home and watch TV.",
            m3: "In the morning, I sometimes clean the house or do some shopping at the market. After that, I spend time with my family and have dinner together.",
            mih: "These days, I try to spend as much time as possible with my baby on weekends. It's really fun to watch him explore the world around him.",
            mal: "Honestly, my weekends are pretty simple, but that's exactly what I love about them. It's my time to recharge after a long week."
          }
        },
        {
          id: "home-3", kind: "combo", typeLabel: "경험",
          en: "Tell me about a memorable day in your neighborhood.",
          ko: "동네에서 보낸 기억에 남는 하루를 이야기해 보세요.",
          expect: "past", sec: [60, 90],
          starters: ["Last ..., there was ... in ... .", "Many people ... and we ... .", "It was a really ... day."],
          tips: ["Last spring, there was a small festival in my neighborhood park.", "Many families came out and enjoyed food and music.", "It was a special day for my family."],
          model: {
            m12: "Last spring, there was a small festival in the park near my home. Many families came out. We ate food and listened to music. It was a special day.",
            m3: "The weather was warm and sunny, so everyone looked happy. My wife and I bought some snacks and sat on the grass for a long time.",
            mih: "What made that day memorable was the friendly atmosphere. People in the neighborhood talked to each other, and it made me feel proud of where I live.",
            mal: "It wasn't a big event, but looking back, it was a perfect day. I hope my baby grows up making memories like that in our neighborhood."
          }
        }
      ]
    },
    {
      id: "travel", emoji: "✈️", name: "해외여행", tags: ["abroad", "domestic", "camping", "drive"],
      questions: [
        {
          id: "travel-1", kind: "combo", typeLabel: "묘사",
          en: "Describe a trip you enjoyed. Where did you go and what did you see?",
          ko: "기억에 남는 여행지와 그곳에서 본 것을 묘사해 보세요.",
          expect: "past", sec: [60, 90],
          starters: ["I went to ... with ... last ... .", "We visited ... and saw ... .", "The food was ... and the view was ... ."],
          tips: ["I went to Japan with my wife last year.", "We visited a beautiful temple in Kyoto.", "The streets were quiet and the food was delicious."],
          model: {
            m12: "I went to Japan with my wife last year. We visited a temple in Kyoto. It was very beautiful. The food was also delicious.",
            m3: "We walked around the old streets and took many photos. The weather was nice, so we went to a few sightseeing spots every day.",
            mih: "What I enjoyed most about the trip was the calm atmosphere. The city was clean and peaceful, and people were very kind to foreigners.",
            mal: "To be honest, it was a trip I'll never forget. I'd love to go back one day and explore the smaller towns around Kyoto."
          }
        },
        {
          id: "travel-2", kind: "combo", typeLabel: "습관",
          en: "How do you usually plan your trips, and what do you like to do when you travel?",
          ko: "여행 계획을 세우는 방식과 여행지에서 좋아하는 활동을 말해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["Before I travel, I usually ... .", "I like to ... and ... .", "When I travel, I always ... ."],
          tips: ["I usually search for information online before I travel.", "I like to make a simple plan with three or four places to visit.", "When I travel, I enjoy trying local food and taking photos."],
          model: {
            m12: "Before I travel, I usually search for information on the internet. I make a simple plan with three or four places. When I travel, I like to try local food.",
            m3: "I don't like to plan too much, because I want to have some free time. However, I always book my hotel and flights early to save money.",
            mih: "These days, I use travel apps to find good restaurants and hidden spots. I think planning a little helps me enjoy the trip much more.",
            mal: "If I could, I'd pack my bags and travel every month. There's nothing better than discovering a new place and tasting something I've never had before."
          }
        },
        {
          id: "travel-3", kind: "combo", typeLabel: "경험",
          en: "Tell me about a memorable experience you had while traveling.",
          ko: "여행 중 기억에 남는 경험을 이야기해 보세요.",
          expect: "past", sec: [60, 90],
          starters: ["During my trip to ..., I ... .", "A ... helped me / I couldn't ... .", "I felt really ... because ... ."],
          tips: ["During my trip to Japan, I got lost in a small town.", "A kind old woman helped me and showed me the way.", "I felt grateful and surprised by her kindness."],
          model: {
            m12: "During my trip to Japan, I got lost in a small town. An old woman helped me. She showed me the way. I felt very thankful.",
            m3: "I couldn't speak much Japanese, but she drew a map for me. She even walked with me to the station, and I was surprised by her kindness.",
            mih: "It was a small thing, but it completely changed my day. Since then, I've tried to be kind to travelers in my own city as well.",
            mal: "Honestly, that moment is what I remember most about the trip. It reminded me that people are kind everywhere, even when you don't share a language."
          }
        }
      ]
    },
    {
      id: "media", emoji: "🎬", name: "영화·음악", tags: ["movie", "music", "reading", "game"],
      questions: [
        {
          id: "media-1", kind: "combo", typeLabel: "묘사",
          en: "Describe a movie or TV show you enjoyed recently. What was it about?",
          ko: "최근 재미있게 본 영화나 드라마의 내용을 묘사해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["Recently, I watched ... .", "It is about ... .", "The story was ... and I liked ... ."],
          tips: ["Recently, I watched a movie about a family that travels together.", "The story was simple but very touching.", "The actors were great, and the music was beautiful."],
          model: {
            m12: "Recently, I watched a movie about a family. It was a simple story, but it was very moving. The actors were great, and I liked the music.",
            m3: "The movie is about a father and his daughter who go on a trip together. At first they don't understand each other, but they become closer during the trip.",
            mih: "What I liked most about the movie was how realistic the characters were. Some scenes made me think about my own family, so I was really moved.",
            mal: "To be honest, I didn't expect much at first, but it turned out to be one of the best movies I've seen this year. I'd definitely recommend it."
          }
        },
        {
          id: "media-2", kind: "combo", typeLabel: "습관",
          en: "How often do you watch movies or listen to music? What do you usually enjoy?",
          ko: "영화·음악을 얼마나 자주 즐기는지, 무엇을 좋아하는지 말해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["I usually watch movies ... .", "I like ... movies because ... .", "I also listen to ... when ... ."],
          tips: ["I usually watch movies on weekends with my wife.", "I like action movies and comedies.", "I often listen to soft music when I work."],
          model: {
            m12: "I usually watch movies on weekends with my wife. I like action movies and comedies. I also listen to music when I work.",
            m3: "During the week, I don't have much free time, so I usually watch one movie on Friday night. When I listen to music, I prefer quiet and relaxing songs.",
            mih: "I think movies are a great way to relax after a busy day. These days, I try to watch movies with my family, so we can talk about them together.",
            mal: "Honestly, I can't imagine my life without music. It helps me focus at work and lifts my mood whenever I feel tired."
          }
        },
        {
          id: "media-3", kind: "combo", typeLabel: "경험",
          en: "Tell me about a memorable time you watched a movie or went to a concert.",
          ko: "영화를 봤거나 공연에 갔던 기억에 남는 경험을 말해 보세요.",
          expect: "past", sec: [60, 90],
          starters: ["Last ..., I went to ... with ... .", "The movie was really ... .", "After that, we ... ."],
          tips: ["Last year, I went to the cinema with my wife on a rainy day.", "The movie was so funny that we laughed the whole time.", "After the movie, we talked about it over dinner."],
          model: {
            m12: "Last year, I went to the cinema with my wife. It was a rainy day. The movie was very funny. We laughed a lot and talked about it over dinner.",
            m3: "I remember the theater was almost full, and everyone laughed at the same scenes. It was fun to share the experience with many people.",
            mih: "What made it so special was that we hadn't been to the cinema for a long time. It felt like a small holiday in the middle of a busy week.",
            mal: "Looking back, it was a simple night, but those little moments make life sweeter. We still laugh about one scene from that movie."
          }
        }
      ]
    },
    {
      id: "health", emoji: "💪", name: "건강·운동", tags: ["health", "walk", "running", "swim"],
      questions: [
        {
          id: "health-1", kind: "combo", typeLabel: "묘사",
          en: "Describe how you take care of your health these days.",
          ko: "요즘 건강을 어떻게 관리하는지 묘사해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["These days, I try to ... .", "I usually ... after work.", "I also try to eat ... and sleep ... ."],
          tips: ["These days, I try to exercise three times a week.", "I go to the gym after work and walk in the park.", "I also try to eat vegetables and get enough sleep."],
          model: {
            m12: "These days, I try to exercise three times a week. I usually go to the gym after work. I also try to eat healthy food and sleep enough.",
            m3: "After I finish work, I spend about an hour at the gym. On days when I'm too tired, I just take a short walk near my home.",
            mih: "Since I have a baby, I've realized how important it is to stay healthy. I'm trying to build small habits that I can keep for a long time.",
            mal: "Honestly, I used to ignore my health, but not anymore. Now I see exercise as a time to clear my head and recharge, not just a chore."
          }
        },
        {
          id: "health-2", kind: "combo", typeLabel: "습관",
          en: "What do you usually do to stay healthy or exercise?",
          ko: "건강을 위해 평소 어떤 운동이나 습관을 하는지 말해 보세요.",
          expect: "present", sec: [60, 90],
          starters: ["I usually go to ... .", "On weekends, I ... for ... minutes.", "I try to ... every day."],
          tips: ["I usually go to the gym after work.", "On weekends, I walk for an hour in the park.", "I try to drink a lot of water every day."],
          model: {
            m12: "I usually go to the gym after work. On weekends, I walk in the park for an hour. I try to drink a lot of water every day.",
            m3: "At the gym, I mostly do weight training and a little running. I also try to stretch every morning, because it helps me feel better.",
            mih: "I think consistency is more important than doing too much at once. So I try to exercise regularly, even if it's just for thirty minutes.",
            mal: "If I miss a workout, I don't feel guilty. I just try to get back on track the next day, because a healthy routine is a long-term game."
          }
        },
        {
          id: "health-3", kind: "combo", typeLabel: "경험",
          en: "Tell me about a time you started a new exercise or health habit.",
          ko: "새로운 운동이나 건강 습관을 시작했던 경험을 말해 보세요.",
          expect: "past", sec: [60, 90],
          starters: ["Last ..., I started ... .", "At first, it was really ... .", "After a few months, I felt ... ."],
          tips: ["Last year, I started going to the gym regularly.", "At first, it was very hard to wake up early.", "After a few months, I felt healthier and happier."],
          model: {
            m12: "Last year, I started going to the gym regularly. At first, it was very hard. But after a few months, I felt healthier and happier.",
            m3: "I decided to start because I was tired all the time. I made a plan to go every Monday, Wednesday, and Friday, and I followed it for six months.",
            mih: "What helped me most was starting small. I didn't try to do too much at once, and slowly, going to the gym became a normal part of my day.",
            mal: "Looking back, it was one of the best decisions I've made. It taught me that small steps can lead to big changes over time."
          }
        }
      ]
    }
  ];

  var ROLEPLAY = [
    {
      id: "rp-11", kind: "roleplay", no: "11번", typeLabel: "롤플레이", shortKo: "골프 학원 등록 문의",
      en: "You are going to sign up for golf lessons at a local golf academy. Ask three or four questions about the program.",
      ko: "동네 골프 학원에 등록하려고 합니다. 수업 프로그램에 대해 세 가지 이상 질문해 보세요. (질문 3~4개 + 마무리 인사)",
      expect: "any", sec: [60, 90],
      starters: ["Hello, I'm calling about ... .", "Could you tell me ... ?", "I was wondering if ... ."],
      tips: ["Hello, I'm calling to ask about your golf lesson program.", "Could you tell me how much the lessons cost?", "I was wondering if you have classes on weekends."],
      model: {
        m12: "Hello, I want to take golf lessons. How much are the lessons? When are the classes? Thank you.",
        m3: "Hi, I'm calling to ask about your golf lesson program. Could you tell me how much it costs for a month? I'd also like to know if there are classes on weekends and if you lend clubs to beginners.",
        mih: "Hello, I'm interested in signing up for golf lessons at your academy. I was wondering if you could give me some information about the schedule and the fees. Also, I'd like to know how many students are in one class.",
        mal: "Good morning, I'm calling because I'd like to sign up for your golf program. I was hoping you could tell me about the lesson schedule, the monthly fee, and whether you offer any trial classes for beginners. Also, I'd appreciate it if you could let me know if I need to bring my own clubs."
      }
    },
    {
      id: "rp-12", kind: "roleplay", no: "12번", typeLabel: "롤플레이", shortKo: "호텔 방 문제 해결 요청",
      en: "You booked a hotel room near the airport for your trip, but when you arrived, the room was not ready and the air conditioner was broken. Call the hotel front desk, explain the problem, and ask three or four questions about a solution.",
      ko: "호텔에 도착했는데 방이 준비되지 않았고 에어컨도 고장 났습니다. 호텔 프런트에 전화해 문제를 설명하고 해결 방법을 묻는 질문 3~4가지를 해 보세요. (문제 설명 + 질문 + 대안 제시)",
      expect: "any", sec: [60, 90],
      starters: ["Hi, I have a problem with ... .", "The ... is not ... .", "Could you ... ? / What can you do for me?"],
      tips: ["Hi, I'm calling because there's a problem with my room.", "The air conditioner isn't working, and the room isn't clean.", "Could you change my room to another one?", "If there are no rooms available, what can you do for me?"],
      model: {
        m12: "Hello, I have a problem with my room. The room is not ready, and the air conditioner is broken. Can you change my room? Thank you.",
        m3: "Hi, I just arrived at the hotel, but my room isn't ready yet and the air conditioner doesn't work. Could you move me to another room as soon as possible? Also, could you tell me how long it will take to fix it?",
        mih: "Excuse me, I'm calling from room 302. I reserved this room a month ago, but when I arrived, it wasn't clean and the air conditioner was broken. I've been waiting for an hour, so I was wondering what you can do for me. Is it possible to upgrade me to another room? Also, could you let me know if there is any compensation for the inconvenience?",
        mal: "Hi, I'm calling because I'm a little frustrated with my room. I booked this room weeks ago, but it still wasn't ready when I got here, and the air conditioner doesn't work at all. I'd really appreciate it if you could change my room right away. If there are no rooms available, could you tell me what other options you can offer? Thank you for your help."
      }
    },
    {
      id: "rp-13", kind: "roleplay", no: "13번", typeLabel: "롤플레이", shortKo: "비 소식으로 티타임 변경",
      en: "Heavy rain made you change your golf tee time. Call your friend and explain what happened, and suggest a new plan.",
      ko: "폭우 때문에 골프 티타임을 바꾸게 됐습니다. 친구에게 전화해 상황을 설명하고 새로운 계획을 제안해 보세요.",
      expect: "any", sec: [60, 90],
      starters: ["Hey, I'm calling about ... .", "The weather will be ..., so ... .", "Why don't we ... ? / Can we ... ?"],
      tips: ["Hey, I'm calling about our golf game tomorrow.", "The weather forecast says it will rain heavily in the morning.", "Why don't we move our tee time to next Saturday?"],
      model: {
        m12: "Hi, I have a problem with our golf game. It will rain a lot tomorrow. I changed our tee time. Can we play next Saturday?",
        m3: "Hey, I just checked the weather, and it's going to rain heavily tomorrow morning. So I called the golf course and changed our tee time. Are you free next Saturday morning instead?",
        mih: "Hi, I'm sorry to call so late, but I have some bad news. Because of the heavy rain tomorrow, the golf course suggested we reschedule. I already moved our tee time to next Saturday at 8 a.m., so please let me know if that works for you.",
        mal: "Hey, I'm really sorry about this, but tomorrow's forecast looks terrible, so I took the liberty of moving our tee time. I booked us next Saturday morning instead. I hope that works for you, and again, I'm sorry for the change."
      }
    }
  ];

  var SUDDEN = [
    {
      id: "sud-1", kind: "sudden", no: "14~15번", typeLabel: "비교", shortKo: "쇼핑 방식의 변화",
      en: "Compare how people bought things in the past and today.",
      ko: "과거와 오늘날 사람들의 구매 방식을 비교해 보세요.",
      expect: "compare", sec: [60, 90],
      starters: ["In the past, people ... .", "These days, people ... .", "One big difference is ... ."],
      tips: ["In the past, people usually went to markets or department stores.", "These days, many people buy things online.", "Shopping online is convenient, but I still like visiting stores."],
      model: {
        m12: "In the past, people went to stores to buy things. Today, many people buy things online. Online shopping is fast and easy.",
        m3: "In the past, people had to visit many stores to compare prices. However, these days we can compare prices on our phones in a few seconds.",
        mih: "One big difference is that online shopping gives us more choices. On the other hand, some people miss the experience of seeing and touching products in person.",
        mal: "Overall, I think technology has made shopping much more convenient. Still, I believe there will always be a place for real stores, especially for things like clothes and gifts."
      }
    },
    {
      id: "sud-2", kind: "sudden", no: "14~15번", typeLabel: "변화·의견", shortKo: "스마트폰이 바꾼 생활",
      en: "Tell me how smartphones have changed our daily lives. Do you think this is a positive change?",
      ko: "스마트폰이 우리 생활을 어떻게 바꿨는지, 긍정적인 변화인지 말해 보세요.",
      expect: "compare", sec: [60, 90],
      starters: ["Smartphones have changed ... .", "Now we can ... with a phone.", "However, some people ... ."],
      tips: ["Smartphones have changed the way we communicate.", "We can do almost everything with a phone, like banking and shopping.", "However, people sometimes look at their phones too much."],
      model: {
        m12: "Smartphones changed our lives a lot. We can call, shop, and study with a phone. I think it is good, but people use them too much.",
        m3: "Now we can check the news, pay for things, and talk to friends anytime. On the other hand, many people spend too much time looking at small screens.",
        mih: "In my opinion, smartphones have made our lives easier in many ways. However, I think it's important to put them down sometimes and talk to people face to face.",
        mal: "I'd say it's a double-edged sword. Smartphones save us a lot of time, but if we're not careful, they can steal our attention from the people around us."
      }
    },
    {
      id: "sud-3", kind: "sudden", no: "14~15번", typeLabel: "비교", shortKo: "도시 vs 시골",
      en: "Compare living in a big city with living in the countryside.",
      ko: "대도시와 시골 생활을 비교해 보세요.",
      expect: "compare", sec: [60, 90],
      starters: ["In a big city, there are ... .", "In the countryside, ... .", "I prefer ... because ... ."],
      tips: ["In a big city, there are many jobs and things to do.", "The countryside is quiet and has fresh air.", "However, it can be less convenient to find good hospitals or schools."],
      model: {
        m12: "Living in a city is busy, but there is a lot to do. Living in the countryside is quiet and the air is clean. I like the city because it is convenient.",
        m3: "In a big city, you can find good hospitals, schools, and restaurants easily. In the countryside, life is slower and people know their neighbors well.",
        mih: "When I compare the two, I think each has its own advantages. Cities give us more opportunities, while the countryside offers peace and nature.",
        mal: "Personally, I prefer the city for now because of my work and my family. But someday, I'd love to live in the countryside for a slower, more relaxing life."
      }
    },
    {
      id: "sud-4", kind: "sudden", no: "14~15번", typeLabel: "사회·실천", shortKo: "쓰레기 줄이기와 재활용",
      en: "What are some ways people can reduce waste and recycle more? Do you practice them?",
      ko: "쓰레기를 줄이고 재활용하는 방법과 내가 실천하는지 말해 보세요.",
      expect: "present", sec: [60, 90],
      starters: ["People can ... and ... .", "Also, we can ... .", "I try to ... every day."],
      tips: ["People can recycle paper, plastic, and glass.", "We can also use reusable bags when we go shopping.", "I try to throw away less food and separate trash every day."],
      model: {
        m12: "People can recycle paper, plastic, and glass. We can also use our own bags. I try to recycle every day.",
        m3: "Also, we can buy products with less packaging, and we can fix things instead of buying new ones. At home, my family separates trash carefully.",
        mih: "I think small habits can make a big difference. For example, I always carry a reusable cup and try to avoid plastic bags whenever I can.",
        mal: "Honestly, I wasn't very careful in the past, but I've been trying harder lately. I believe if everyone does a little, we can protect the environment together."
      }
    },
    {
      id: "sud-5", kind: "sudden", no: "14~15번", typeLabel: "비교·변화", shortKo: "일하는 방식과 재택근무",
      en: "How has the way people work changed compared to the past? What do you think about remote work?",
      ko: "일하는 방식이 과거와 어떻게 달라졌는지, 재택근무에 대해 어떻게 생각하는지 말해 보세요.",
      expect: "compare", sec: [60, 90],
      starters: ["In the past, people ... .", "Nowadays, many people ... .", "I think ... because ... ."],
      tips: ["In the past, most people went to an office every day.", "These days, many people work from home using computers.", "I think remote work is convenient, but face-to-face meetings are still important."],
      model: {
        m12: "In the past, people went to the office every day. Now, many people work at home. I think remote work is good, but I like meeting my team.",
        m3: "With the internet, people can have meetings online and work from anywhere. On the other hand, some people feel lonely when they work alone at home.",
        mih: "In my opinion, the biggest change is flexibility. People can choose where and when to work, but companies also need to find ways to keep their teams connected.",
        mal: "As for me, I prefer a hybrid style where I can work from home some days and go to the office on others. That way, I get the best of both worlds."
      }
    },
    {
      id: "sud-6", kind: "sudden", no: "14~15번", typeLabel: "비교", shortKo: "집에서 영화 vs 극장",
      en: "Compare watching movies at home with going to the cinema. Which do you prefer and why?",
      ko: "집에서 영화 보기와 극장에서 보기 중 무엇을 더 좋아하는지 이유와 함께 말해 보세요.",
      expect: "compare", sec: [60, 90],
      starters: ["At home, I can ... and ... .", "At the cinema, the screen is ... .", "I prefer ... because ... ."],
      tips: ["Watching movies at home is comfortable and cheap.", "At the cinema, the sound and screen are much bigger.", "I prefer going to the cinema because I can focus on the movie."],
      model: {
        m12: "I like watching movies at home because it is comfortable. At the cinema, the screen is big and the sound is good. I prefer the cinema because it is exciting.",
        m3: "At home, I can pause the movie and eat my own snacks. However, at the cinema, I can enjoy the movie without any interruptions.",
        mih: "When I watch a movie at home, it's easy to get distracted by my phone. That's why I prefer the cinema for big films, although home is great for relaxing.",
        mal: "To be honest, it depends on the movie. For an action film, nothing beats the big screen, but for a quiet drama, my sofa at home is perfect."
      }
    }
  ];

  var TEMPLATES = [
    {
      id: "survive", title: "초급 생존 만능 패턴", sub: "막혔을 때 · 3문장 공식 · 쉬운 연결어", featured: true,
      items: [
        { tag: "막혔을 때", en: "Well, that's a good question. Let me think for a second.", ko: "좋은 질문이네요. 잠깐 생각해 볼게요." },
        { tag: "막혔을 때", en: "Hmm, I've never thought about that, but I think it's good.", ko: "그 생각은 해본 적 없는데, 좋은 것 같아요." },
        { tag: "막혔을 때", en: "Actually, I'm not sure, but in my case, I usually just ...", ko: "잘은 모르지만 저는 보통 그냥 …" },
        { tag: "막혔을 때", en: "Sorry, I don't know the exact word. It's like a ... thing.", ko: "정확한 단어는 모르겠고, … 같은 거예요." },
        { tag: "3문장 공식", en: "I usually ... (conclusion)", ko: "결론: 나는 보통 …" },
        { tag: "3문장 공식", en: "Because it's really ... and ... (reason)", ko: "이유: 왜냐하면 정말 …" },
        { tag: "3문장 공식", en: "So I feel really happy / relaxed. (feeling)", ko: "느낌: 그래서 정말 기뻐요 / 편안해요." },
        { tag: "쉬운 연결어", en: "Also, I like to ...", ko: "또한 나는 …" },
        { tag: "쉬운 연결어", en: "Actually, it's not too hard.", ko: "사실 그렇게 어렵지 않아요." },
        { tag: "쉬운 연결어", en: "Because it's cheap and easy.", ko: "왜냐하면 싸고 쉬워요." }
      ]
    },
    {
      id: "opener", title: "오프너",
      items: [
        { en: "Well, let me think for a second.", ko: "음, 잠깐 생각 좀 해볼게요." },
        { en: "Actually, there's an interesting story about this.", ko: "사실 이거에 얽힌 재미있는 이야기가 있어요." },
        { en: "To be honest, I hadn't thought about it before, but ...", ko: "솔직히 전에는 생각해본 적 없는데요, …" },
        { en: "You know, this is my favorite topic to talk about.", ko: "있잖아요, 이건 제가 제일 좋아하는 주제예요." }
      ]
    },
    {
      id: "feeling", title: "감정 표현",
      items: [
        { en: "I was over the moon.", ko: "정말 기뻤어요 (하늘로 날아갈 것 같았어요)." },
        { en: "It was a bit disappointing at first.", ko: "처음에는 좀 아쉬웠어요." },
        { en: "I felt a huge sense of relief.", ko: "정말 큰 안도감을 느꼈어요." },
        { en: "It made my day.", ko: "덕분에 하루가 정말 좋아졌어요." }
      ]
    },
    {
      id: "solve", title: "문제 해결 (롤플레이)",
      items: [
        { en: "I was wondering if you could help me with something.", ko: "혹시 도움을 받을 수 있을까요?" },
        { en: "Would it be possible to change it to another day?", ko: "다른 날로 바꿀 수 있을까요?" },
        { en: "I'd really appreciate it if you could check it for me.", ko: "한 번 확인해 주시면 정말 감사하겠습니다." },
        { en: "If that's not possible, what other options do I have?", ko: "그게 안 된다면 다른 방법은 무엇이 있나요?" }
      ]
    },
    {
      id: "compare", title: "비교 문장",
      items: [
        { en: "Compared to the past, ...", ko: "과거와 비교하면 …" },
        { en: "One big difference is that ...", ko: "가장 큰 차이는 …라는 점이에요." },
        { en: "On the other hand, ...", ko: "반면에 …" },
        { en: "Nowadays, ..., whereas in the past ...", ko: "요즘에는 …, 반면 과거에는 …" }
      ]
    },
    {
      id: "closing", title: "의견 · 마무리",
      items: [
        { en: "In my opinion, ...", ko: "제 생각에는 …" },
        { en: "Overall, I'd say ...", ko: "전체적으로 말하자면 …" },
        { en: "That's why I think ...", ko: "그래서 저는 …라고 생각해요." },
        { en: "So, all in all, ...", ko: "그래서 종합해 보면 …" }
      ]
    }
  ];

  var ALL_QUESTIONS = [INTRO].concat(
    COMBO_TOPICS.reduce(function (a, t) { return a.concat(t.questions); }, []),
    ROLEPLAY,
    SUDDEN
  );

  var QUESTION_MAP = {};
  ALL_QUESTIONS.forEach(function (q) { QUESTION_MAP[q.id] = q; });

  var TOPIC_OF = {};
  COMBO_TOPICS.forEach(function (t) {
    t.questions.forEach(function (q) { TOPIC_OF[q.id] = t; });
  });

  global.SF_DATA = {
    GRADES: GRADES,
    DEFAULT_GRADE: DEFAULT_GRADE,
    SURVEY_SCHEMA: SURVEY_SCHEMA,
    DEFAULT_SURVEY: DEFAULT_SURVEY,
    INTRO: INTRO,
    COMBO_TOPICS: COMBO_TOPICS,
    ROLEPLAY: ROLEPLAY,
    SUDDEN: SUDDEN,
    TEMPLATES: TEMPLATES,
    ALL_QUESTIONS: ALL_QUESTIONS,
    QUESTION_MAP: QUESTION_MAP,
    TOPIC_OF: TOPIC_OF
  };
})(window);
