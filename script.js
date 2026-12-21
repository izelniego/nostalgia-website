// Y2K Nostalgic Website JavaScript

function handleBrokenImage(img) {
    const backup = img.dataset.fallback;
    if (backup) {
        delete img.dataset.fallback;
        img.src = backup;
        return;
    }
    const box = document.createElement('div');
    box.className = 'img-fallback';
    box.textContent = img.alt || 'Image';
    img.replaceWith(box);
}

document.addEventListener('error', function(e) {
    if (e.target.tagName === 'IMG') handleBrokenImage(e.target);
}, true);

// This script is deferred, so some images may have failed before the listener existed
Array.from(document.images).forEach(function(img) {
    if (img.complete && img.naturalWidth === 0) handleBrokenImage(img);
});

// localStorage throws when the browser blocks it, and saved data can be corrupt
function loadSaved(key, defaultValue) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return value === null ? defaultValue : value;
    } catch (err) {
        return defaultValue;
    }
}

function save(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
        // The site still works, it just won't remember
    }
}

document.addEventListener('DOMContentLoaded', function() {
    const $ = id => document.getElementById(id);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
        document.querySelectorAll('marquee').forEach(m => m.stop && m.stop());
    }

    // =========================================================================
    // Sound (everything is synthesized, there are no audio files)
    // =========================================================================
    let audio = null;

    function getAudio() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!audio) audio = new AudioCtx();
        if (audio.state !== 'running') audio.resume();
        return audio;
    }

    function tone(ctx, out, type, freq, start, length, volume) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(volume, start);
        gain.gain.setValueAtTime(volume, start + length * 0.6);
        gain.gain.linearRampToValueAtTime(0, start + length);
        osc.connect(gain).connect(out);
        osc.start(start);
        osc.stop(start + length);
        return osc;
    }

    function noise(ctx, out, start, length, volume, freq) {
        const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const source = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        source.buffer = buffer;
        filter.type = 'bandpass';
        filter.frequency.value = freq;
        gain.gain.setValueAtTime(volume, start);
        gain.gain.linearRampToValueAtTime(0, start + length);
        source.connect(filter).connect(gain).connect(out);
        source.start(start);
    }

    function playDialup() {
        const ctx = getAudio();
        if (!ctx) return null;
        const out = ctx.createGain();
        out.gain.value = 0.12;
        out.connect(ctx.destination);
        const t = ctx.currentTime + 0.05;

        tone(ctx, out, 'sine', 350, t, 0.5, 0.6);
        tone(ctx, out, 'sine', 440, t, 0.5, 0.6);
        [[697, 1209], [770, 1336], [852, 1477], [697, 1336], [941, 1336], [770, 1209], [852, 1209]].forEach((pair, i) => {
            pair.forEach(freq => tone(ctx, out, 'sine', freq, t + 0.6 + i * 0.1, 0.08, 0.6));
        });
        tone(ctx, out, 'sine', 2100, t + 1.5, 0.6, 0.5);
        [1200, 2400, 1200, 2400, 980, 1650].forEach((freq, i) => {
            tone(ctx, out, 'square', freq, t + 2.15 + i * 0.09, 0.09, 0.25);
        });
        noise(ctx, out, t + 2.7, 0.7, 1, 1800);
        tone(ctx, out, 'sawtooth', 600, t + 3.2, 0.25, 0.3);
        noise(ctx, out, t + 3.4, 1.2, 1.2, 1200);
        return out;
    }

    // =========================================================================
    // Welcome popup and dial-up intro
    // =========================================================================
    const popup = $('welcome-popup');
    const dialupStages = [
        { text: 'Dialing...', progress: 10 },
        { text: 'beeee booo beee dooo KSSSHHHH...', progress: 25 },
        { text: 'Connecting to AOL...', progress: 40 },
        { text: 'KSSSHHH DINGDINGDING...', progress: 55 },
        { text: 'Verifying username and password...', progress: 70 },
        { text: 'Negotiating connection speed: 56kbps', progress: 85 },
        { text: 'Connected! Welcome to the World Wide Web!', progress: 100 }
    ];
    let dialupTimer = null;
    let dialupSound = null;

    function closePopup() {
        clearTimeout(dialupTimer);
        if (dialupSound) dialupSound.disconnect();
        popup.style.display = 'none';
    }

    function runDialupStage(index) {
        if (index === dialupStages.length) {
            closePopup();
            return;
        }
        $('dialup-text').textContent = dialupStages[index].text;
        $('dialup-bar').style.width = dialupStages[index].progress + '%';
        dialupTimer = setTimeout(() => runDialupStage(index + 1), 680);
    }

    $('enter-site').addEventListener('click', function() {
        this.style.display = 'none';
        $('dialup-status').style.display = 'block';
        dialupSound = playDialup();
        runDialupStage(0);
    });

    $('skip-intro').addEventListener('click', function(e) {
        e.preventDefault();
        closePopup();
    });

    $('enter-site').focus({ preventScroll: true });

    // =========================================================================
    // Navigation
    // =========================================================================
    const navLinks = document.querySelectorAll('nav a');
    const sections = document.querySelectorAll('main section');
    const transitions = ['section-fade-in', 'section-slide-in', 'section-pixelate-in', 'section-zoom-in'];
    let transitionIndex = 0;

    function sectionFromHash(hash) {
        return Array.from(sections).find(s => '#' + s.id === hash);
    }

    function showSection(section) {
        sections.forEach(s => s.classList.toggle('active-section', s === section));
        navLinks.forEach(link => {
            const isCurrent = link.hash === '#' + section.id;
            link.classList.toggle('active', isCurrent);
            if (isCurrent) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });
        section.style.animation = transitions[transitionIndex++ % transitions.length] + ' 0.4s ease-out';
    }

    document.addEventListener('click', function(e) {
        const link = e.target.closest('a[href^="#"]');
        const section = link && sectionFromHash(link.hash);
        if (!section) return;
        e.preventDefault();
        if (location.hash !== link.hash) history.pushState(null, '', link.hash);
        showSection(section);
        if (!link.closest('nav')) $('main-content').scrollIntoView();
    });

    window.addEventListener('popstate', function() {
        const section = location.hash ? sectionFromHash(location.hash) : $('home');
        if (section) showSection(section);
    });

    const linkedSection = sectionFromHash(location.hash);
    if (linkedSection) showSection(linkedSection);

    document.querySelector('.back-to-top a').addEventListener('click', function(e) {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    });

    // =========================================================================
    // Music player: one original loop per track
    // chords and lead are scale degrees; null is a rest
    // =========================================================================
    const _ = null;
    const songs = [
        { title: '"...Baby One More Time" - Britney Spears', bpm: 96, root: 60, minor: true, chords: [0, 5, 2, 6],
          lead: [0, _, 2, 4, _, 4, 2, _, 4, _, 7, 6, 4, _, 2, 1] },
        { title: '"I Want It That Way" - Backstreet Boys', bpm: 84, root: 57, minor: false, chords: [0, 4, 5, 3],
          lead: [4, _, _, 2, 4, _, 5, _, 7, _, 5, 4, 2, _, _, _] },
        { title: '"No Scrubs" - TLC', bpm: 92, root: 56, minor: true, chords: [0, 3, 4, 0],
          lead: [7, 4, _, 7, 4, _, 2, 4, _, 0, 2, _, 4, _, 2, _] },
        { title: '"Wannabe" - Spice Girls', bpm: 112, root: 59, minor: false, chords: [0, 1, 3, 4],
          lead: [0, 0, _, 2, _, 4, 4, _, 7, _, 4, _, 2, 4, 0, _] },
        { title: '"Bye Bye Bye" - *NSYNC', bpm: 118, root: 55, minor: true, chords: [0, 0, 5, 6],
          lead: [4, _, 4, _, 2, 0, _, 2, 7, _, 7, _, 6, 4, _, 2] },
        { title: '"Say My Name" - Destiny\'s Child', bpm: 100, root: 58, minor: true, chords: [0, 6, 5, 4],
          lead: [_, 0, 2, _, 4, _, 7, 4, _, 6, 4, _, 2, 0, _, _] },
        { title: '"Genie in a Bottle" - Christina Aguilera', bpm: 88, root: 53, minor: true, chords: [0, 2, 3, 5],
          lead: [7, _, 6, 7, _, 4, _, _, 5, _, 4, 5, _, 2, _, _] }
    ];
    let currentSong = 0;
    let musicTimer = null;
    let musicOut = null;

    function noteFreq(song, degree) {
        const scale = song.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
        const midi = song.root + scale[degree % 7] + 12 * Math.floor(degree / 7);
        return 440 * Math.pow(2, (midi - 69) / 12);
    }

    function scheduleStep(ctx, song, step, time, length) {
        const beat = step % 8;
        const chord = song.chords[Math.floor(step / 8) % 4];
        const lead = song.lead[step % 16];
        if ([0, 3, 4, 6].includes(beat)) tone(ctx, musicOut, 'triangle', noteFreq(song, chord) / 4, time, length, 0.9);
        tone(ctx, musicOut, 'square', noteFreq(song, chord + [0, 2, 4, 2][beat % 4]), time, length * 0.5, 0.12);
        if (lead !== null) tone(ctx, musicOut, 'square', noteFreq(song, chord + lead), time, length * 0.9, 0.28);
        if (beat % 4 === 0) {
            tone(ctx, musicOut, 'sine', 150, time, 0.14, 0.9).frequency.exponentialRampToValueAtTime(45, time + 0.13);
        }
        noise(ctx, musicOut, time, beat % 4 === 2 ? 0.12 : 0.03, beat % 4 === 2 ? 0.7 : 0.25, beat % 4 === 2 ? 1800 : 8000);
    }

    function stopMusic() {
        clearInterval(musicTimer);
        musicTimer = null;
        if (musicOut) musicOut.disconnect();
        musicOut = null;
        updatePlayer();
    }

    function startMusic() {
        stopMusic();
        const ctx = getAudio();
        if (!ctx) {
            alert('Your browser can\'t play sound. Try Netscape Navigator 4.0!');
            return;
        }
        musicOut = ctx.createGain();
        musicOut.gain.value = 0.15;
        musicOut.connect(ctx.destination);

        const song = songs[currentSong];
        const stepLength = 30 / song.bpm;
        let step = 0;
        let nextTime = ctx.currentTime + 0.1;
        // Background tabs slow timers down to once a second, so stay further ahead there
        function fillQueue() {
            if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
            while (nextTime < ctx.currentTime + (document.hidden ? 1.5 : 0.4)) {
                scheduleStep(ctx, song, step++, nextTime, stepLength);
                nextTime += stepLength;
            }
        }
        fillQueue();
        musicTimer = setInterval(fillQueue, 100);
        updatePlayer();
    }

    function updatePlayer() {
        const playing = musicTimer !== null;
        $('song-title').textContent = songs[currentSong].title;
        $('midi-title').textContent = songs[currentSong].title;
        $('play').textContent = playing ? '❚❚' : '▶';
        $('play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
        $('toggle-music').textContent = playing ? 'Stop Music' : 'Play Music';
        $('cd').classList.toggle('paused', !playing);
        document.querySelectorAll('.playlist li').forEach((li, i) => li.classList.toggle('current', i === currentSong));
    }

    function toggleMusic() {
        if (musicTimer === null) startMusic();
        else stopMusic();
    }

    function changeSong(offset) {
        currentSong = (currentSong + offset + songs.length) % songs.length;
        startMusic();
    }

    $('play').addEventListener('click', toggleMusic);
    $('prev').addEventListener('click', () => changeSong(-1));
    $('next').addEventListener('click', () => changeSong(1));
    $('toggle-music').addEventListener('click', function(e) {
        e.preventDefault();
        toggleMusic();
    });
    updatePlayer();

    // =========================================================================
    // Guestbook
    // =========================================================================
    const guestbookForm = $('guestbook-form');
    const moodEmojis = { happy: '😊', sad: '😢', excited: '🤩', bored: '😴', confused: '🤔' };
    const savedEntries = loadSaved('y2k-guestbook', []);
    let guestbook = Array.isArray(savedEntries) ? savedEntries.filter(entry => entry && entry.name && entry.message) : [];

    function addGuestbookEntry(entry) {
        const div = document.createElement('div');
        div.className = 'entry';

        const header = document.createElement('p');
        header.className = 'entry-header';
        header.textContent = 'From: ' + entry.name + (entry.asl ? ' (' + entry.asl + ')' : '') + ' - ' + entry.date;

        if (moodEmojis[entry.mood]) {
            const mood = document.createElement('span');
            mood.className = 'entry-mood';
            mood.textContent = moodEmojis[entry.mood];
            header.appendChild(mood);
        }

        const message = document.createElement('p');
        message.className = 'entry-message';
        message.textContent = entry.message;

        div.append(header, message);
        const firstEntry = $('guestbook-entries').querySelector('.entry');
        $('guestbook-entries').insertBefore(div, firstEntry);
    }

    guestbook.slice().reverse().forEach(addGuestbookEntry);

    $('message').addEventListener('input', function() {
        $('char-count').textContent = '(' + this.value.length + '/500)';
    });

    guestbookForm.addEventListener('submit', function(e) {
        e.preventDefault();
        const entry = {
            name: $('name').value.trim(),
            asl: $('asl').value.trim(),
            message: $('message').value.trim(),
            mood: $('mood').value,
            date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' })
        };
        if (!entry.name || !entry.message) {
            alert('Please fill in your name and a message!');
            return;
        }
        guestbook = [entry].concat(guestbook).slice(0, 50);
        save('y2k-guestbook', guestbook);
        addGuestbookEntry(entry);
        guestbookForm.reset();
        $('char-count').textContent = '(0/500)';
        alert('Thanks for signing my guestbook!');
    });

    // =========================================================================
    // Daily poll: starting votes plus the visitor's own
    // =========================================================================
    const pollVotes = { nsync: 45, bsb: 35, '98degrees': 15, 'o-town': 5 };
    const today = new Date().toDateString();

    function showPollResults(vote) {
        const total = Object.values(pollVotes).reduce((sum, n) => sum + n, 0) + 1;
        Object.keys(pollVotes).forEach(id => {
            const percent = Math.round((pollVotes[id] + (id === vote ? 1 : 0)) / total * 100);
            const bar = document.createElement('div');
            bar.className = 'result-bar';
            bar.style.setProperty('--pct', percent + '%');
            bar.textContent = document.querySelector('label[for="' + id + '"]').textContent +
                ' (' + percent + '%)' + (id === vote ? ' ← your vote!' : '');
            $('poll-results').appendChild(bar);
        });
        $('poll-form').style.display = 'none';
    }

    const savedVote = loadSaved('y2k-poll', {});
    if (savedVote.date === today && savedVote.vote in pollVotes) showPollResults(savedVote.vote);

    $('poll-form').addEventListener('submit', function(e) {
        e.preventDefault();
        const selected = this.querySelector('input:checked');
        if (!selected) {
            alert('Please select an option before voting!');
            return;
        }
        save('y2k-poll', { date: today, vote: selected.value });
        showPollResults(selected.value);
    });

    // =========================================================================
    // Joke links
    // =========================================================================
    function alertOnClick(selector, message) {
        document.querySelectorAll(selector).forEach(link => {
            link.addEventListener('click', function(e) {
                e.preventDefault();
                alert(message);
            });
        });
    }

    alertOnClick('.links a', 'This link is broken!\n\n"This page has been removed because GeoCities has closed."\n\nRIP GeoCities 1994-2009');
    alertOnClick('.webring-nav a', 'The webring has disbanded.\nAll good things must come to an end! 💔');
    alertOnClick('footer a[href="#"]:not(#toggle-music)', 'Service no longer available.\nTry MySpace instead! 😂');

    // =========================================================================
    // Visitor counter
    // =========================================================================
    let visitors = Number(loadSaved('y2k-visitor-count', 1337)) || 1337;

    function countVisitor() {
        visitors++;
        save('y2k-visitor-count', visitors);
        $('counter').textContent = visitors.toLocaleString('en-US');
        $('counter-digits').replaceChildren(...String(visitors).padStart(6, '0').split('').map(digit => {
            const span = document.createElement('span');
            span.textContent = digit;
            return span;
        }));
    }

    countVisitor();
    setInterval(countVisitor, 60000);

    // =========================================================================
    // Cursor trail (mouse only: on touch screens the dots get stuck where you tap)
    // =========================================================================
    if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reducedMotion) {
        const trailLength = 20;
        const trail = Array.from({ length: trailLength }, () => $('cursor-trail').appendChild(document.createElement('div')));
        const positions = [];
        let fadeTimer;

        document.addEventListener('mousemove', function(e) {
            // Browsers also send this event on page load, before the mouse has moved
            if (!e.movementX && !e.movementY) return;
            clearTimeout(fadeTimer);
            fadeTimer = setTimeout(() => {
                positions.length = 0;
                trail.forEach(dot => { dot.style.opacity = 0; });
            }, 300);
            positions.unshift([e.clientX, e.clientY]);
            positions.length = Math.min(positions.length, trailLength);
            positions.forEach(([x, y], i) => {
                trail[i].style.left = x + 'px';
                trail[i].style.top = y + 'px';
                trail[i].style.opacity = 1 - i / trailLength;
            });
        });
    }

    // =========================================================================
    // Sparkles
    // =========================================================================
    if (!reducedMotion) {
        const sparkles = Array.from({ length: 10 }, () => {
            const sparkle = document.createElement('div');
            sparkle.className = 'sparkle';
            return document.body.appendChild(sparkle);
        });
        let sparkleIndex = 0;

        setInterval(function() {
            const sparkle = sparkles[sparkleIndex++ % sparkles.length];
            sparkle.style.left = Math.random() * 100 + 'vw';
            sparkle.style.top = Math.random() * 100 + 'vh';
            sparkle.style.backgroundColor = 'hsl(' + Math.random() * 360 + ', 100%, 75%)';
            sparkle.style.opacity = '1';
            setTimeout(() => { sparkle.style.opacity = '0'; }, 500);
        }, 500);
    }

    // =========================================================================
    // Easter eggs
    // =========================================================================
    function onFifthClick(element, action) {
        let clicks = 0;
        element.addEventListener('click', function() {
            clicks++;
            if (clicks === 5) {
                clicks = 0;
                action();
            }
        });
    }

    function showBsod() {
        $('bsod').style.display = 'flex';
        setTimeout(function() {
            function dismiss() {
                $('bsod').style.display = 'none';
                document.removeEventListener('keydown', dismiss);
                document.removeEventListener('click', dismiss);
            }
            document.addEventListener('keydown', dismiss);
            document.addEventListener('click', dismiss);
        }, 2000);
    }

    function triggerGlitch() {
        document.body.classList.add('glitching');
        setTimeout(() => document.body.classList.remove('glitching'), 2000);
    }

    onFifthClick($('construction'), showBsod);
    // Phones have no keyboard to type "y2k" on
    onFifthClick(document.querySelector('.glitter-text'), triggerGlitch);

    const konamiCode = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a';
    let recentKeys = [];

    document.addEventListener('keydown', function(e) {
        if (!e.key || e.target.closest('input, textarea, select')) return;
        recentKeys = recentKeys.concat(e.key.length === 1 ? e.key.toLowerCase() : e.key).slice(-10);
        const typed = recentKeys.join(' ');

        if (typed === konamiCode) {
            document.body.classList.add('super-y2k');
            alert('You found the secret code! Welcome to SUPER Y2K MODE!');
        } else if (typed.endsWith('y 2 k')) {
            triggerGlitch();
        }
    });

    // =========================================================================
    // Y2K trivia quiz
    // =========================================================================
    const quizQuestions = [
        {
            question: 'What year did the movie "Titanic" come out?',
            options: ['1995', '1996', '1997', '1998'],
            correct: 2
        },
        {
            question: 'What does A/S/L stand for?',
            options: ['Age/Sex/Location', 'Always Searching Lazily', 'American Sign Language', 'Ask Someone Later'],
            correct: 0
        },
        {
            question: 'Which Spice Girl was known as "Scary Spice"?',
            options: ['Victoria Beckham', 'Mel C', 'Mel B', 'Emma Bunton'],
            correct: 2
        },
        {
            question: 'What was the name of the popular instant messaging service by AOL?',
            options: ['MSN Messenger', 'ICQ', 'AIM', 'Yahoo Pager'],
            correct: 2
        },
        {
            question: 'Which boy band sang "I Want It That Way"?',
            options: ['*NSYNC', 'Backstreet Boys', '98 Degrees', 'O-Town'],
            correct: 1
        },
        {
            question: 'Which free web hosting service did Yahoo! buy in 1999?',
            options: ['Angelfire', 'Tripod', 'GeoCities', 'Xanga'],
            correct: 2
        },
        {
            question: 'What movie featured the quote "As if!"?',
            options: ['Mean Girls', 'Clueless', '10 Things I Hate About You', 'She\'s All That'],
            correct: 1
        },
        {
            question: 'Which search engine had a butler who answered your questions?',
            options: ['Yahoo!', 'Ask Jeeves', 'AltaVista', 'Lycos'],
            correct: 1
        },
        {
            question: 'What file-sharing service was shut down in 2001?',
            options: ['LimeWire', 'Napster', 'Kazaa', 'BearShare'],
            correct: 1
        },
        {
            question: 'Which phone from 2000 is famous for Snake and being nearly indestructible?',
            options: ['Motorola Razr', 'Nokia 3310', 'BlackBerry', 'iPhone'],
            correct: 1
        },
        {
            question: 'What does "Y2K" stand for?',
            options: ['Year 2 Kilo', 'Year 2000', 'Youth 2000', 'Yesterday\'s 2K'],
            correct: 1
        },
        {
            question: 'Which TV show featured the characters Ross, Rachel, and Chandler?',
            options: ['Seinfeld', 'Frasier', 'Friends', 'Will & Grace'],
            correct: 2
        },
        {
            question: 'What was the top speed of a typical dial-up modem in 1999?',
            options: ['56 kbps', '1 Mbps', '10 Mbps', '100 Mbps'],
            correct: 0
        },
        {
            question: 'Which egg-shaped virtual pet was a 90s craze?',
            options: ['Furby', 'Tamagotchi', 'Neopets', 'Webkinz'],
            correct: 1
        },
        {
            question: 'Which movie had Leonardo DiCaprio saying "I\'m the king of the world!"?',
            options: ['Romeo + Juliet', 'The Beach', 'Titanic', 'The Man in the Iron Mask'],
            correct: 2
        }
    ];

    let quizRound = [];
    let quizIndex = 0;
    let quizScore = 0;

    function shuffle(items) {
        const shuffled = items.slice();
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    function updateQuizScore() {
        $('quiz-score-text').textContent = 'Score: ' + quizScore + '/' + quizRound.length;
    }

    function startQuiz() {
        quizRound = shuffle(quizQuestions).slice(0, 10);
        quizIndex = 0;
        quizScore = 0;
        $('quiz-start').style.display = 'none';
        $('quiz-result').style.display = 'none';
        $('quiz-progress').style.display = 'block';
        updateQuizScore();
        showQuestion();
    }

    function showQuestion() {
        const question = quizRound[quizIndex];
        $('quiz-question').textContent = 'Q' + (quizIndex + 1) + '/' + quizRound.length + ': ' + question.question;
        $('quiz-progress-bar').style.width = quizIndex / quizRound.length * 100 + '%';
        $('quiz-options').replaceChildren(...question.options.map((option, i) => {
            const button = document.createElement('button');
            button.className = 'quiz-option';
            button.textContent = option;
            button.addEventListener('click', () => answerQuestion(i));
            return button;
        }));
    }

    function answerQuestion(choice) {
        const correct = quizRound[quizIndex].correct;
        const buttons = $('quiz-options').querySelectorAll('.quiz-option');
        buttons.forEach(button => { button.disabled = true; });
        buttons[correct].classList.add('correct');
        buttons[correct].textContent += ' ✔';
        if (choice === correct) {
            quizScore++;
        } else {
            buttons[choice].classList.add('wrong');
            buttons[choice].textContent += ' ✘';
        }
        updateQuizScore();

        setTimeout(function() {
            quizIndex++;
            if (quizIndex < quizRound.length) showQuestion();
            else showQuizResult();
        }, 1200);
    }

    function showQuizResult() {
        const percent = Math.round(quizScore / quizRound.length * 100);
        let badge = '😬 Y2K Who? Were you even alive in the 90s?!';
        if (percent === 100) badge = '🏆 Y2K Master! You are totally all that!';
        else if (percent >= 80) badge = '⭐ Y2K Expert! You so totally rock!';
        else if (percent >= 60) badge = '✨ Y2K Fan! Talk to the hand... you know your stuff!';
        else if (percent >= 40) badge = '🌟 Y2K Newbie! Not bad, but study up buttercup!';

        $('quiz-question').textContent = '';
        $('quiz-options').replaceChildren();
        $('quiz-progress-bar').style.width = '100%';
        $('quiz-final-score').textContent = 'You scored ' + quizScore + '/' + quizRound.length + ' (' + percent + '%)';
        $('quiz-badge').textContent = badge;
        $('quiz-result').style.display = 'block';
    }

    $('quiz-start').addEventListener('click', startQuiz);
    $('quiz-restart').addEventListener('click', startQuiz);

    // =========================================================================
    // AIM chat
    // =========================================================================
    const aimChat = $('aim-chat');
    const greetings = {
        ChandlerBing: "Hey! Could this chat BE any more exciting?",
        RossGeller: "Hey! Did you know the word 'chat' comes from Middle English?",
        MonicaGeller: "Hi! Oh good, I was just organizing my buddy list alphabetically!"
    };
    const buddyResponses = {
        ChandlerBing: [
            "Could this BE any more of a conversation?",
            "I'm not great at the advice. Can I interest you in a sarcastic comment?",
            "I say more dumb things before 9am than most people say all day.",
            "I'm hopeless, and awkward, and desperate for love!",
            "So it seems like this internet thing is here to stay.",
            "Okay, you have to stop the Q-tip when there's resistance!",
            "I'm funny, right? What do you know, you're a door!"
        ],
        RossGeller: [
            "We were on a BREAK!",
            "PIVOT! PIVOT! PIVOOOOT!",
            "You know, I have a PhD... just saying.",
            "It's not that common, it doesn't happen to every guy, and it IS a big deal!",
            "I'm fine. TOTALLY FINE.",
            "My sandwich? MY SANDWICH?!",
            "Could you BE any more like Chandler right now?"
        ],
        MonicaGeller: [
            "I KNOW! *claps excitedly*",
            "Welcome! Make yourself at home... but use a coaster!",
            "I got the place clean, made lunch, AND reorganized the closet. What have YOU done today?",
            "Rules are good! Rules help control the fun!",
            "SEVEN! SEVEN! SEVEN!",
            "I'm breezy! I'm not trying to be breezy, I AM breezy!",
            "That's it! You just lost your bathroom privileges!"
        ]
    };

    // One conversation per buddy, so replies never land in someone else's window
    const chats = {};
    let currentBuddy = null;

    function renderChat() {
        const chat = chats[currentBuddy];
        $('aim-chat-title').textContent = currentBuddy + ' - Instant Message';
        $('aim-typing-name').textContent = currentBuddy;
        $('aim-typing').style.display = chat.pendingReplies ? 'block' : 'none';
        $('aim-messages').replaceChildren(...chat.messages.map(message => {
            const line = document.createElement('div');
            line.className = 'aim-msg';
            const name = document.createElement('span');
            name.className = 'aim-username ' + (message.self ? 'self' : 'buddy-name');
            name.textContent = (message.self ? 'You' : currentBuddy) + ': ';
            line.append(name, message.text);
            return line;
        }));
        $('aim-messages').scrollTop = $('aim-messages').scrollHeight;
    }

    function moveChat(left, top) {
        const maxLeft = window.innerWidth - aimChat.offsetWidth;
        const maxTop = window.innerHeight - $('aim-titlebar').offsetHeight;
        aimChat.style.left = Math.max(0, Math.min(left, maxLeft)) + 'px';
        aimChat.style.top = Math.max(0, Math.min(top, maxTop)) + 'px';
        aimChat.style.right = 'auto';
        aimChat.style.bottom = 'auto';
    }

    function setMinimized(minimized) {
        aimChat.classList.toggle('minimized', minimized);
        $('aim-minimize').textContent = minimized ? '□' : '_';
        $('aim-minimize').setAttribute('aria-label', minimized ? 'Restore chat' : 'Minimize chat');
    }

    function openChat(buddy) {
        if (!chats[buddy]) {
            chats[buddy] = { messages: [{ text: greetings[buddy] }], pendingReplies: 0, nextResponse: 0 };
        }
        currentBuddy = buddy;
        aimChat.style.display = 'block';
        setMinimized(false);
        renderChat();
    }

    function sendMessage() {
        const text = $('aim-input').value.trim();
        if (!text) return;
        $('aim-input').value = '';

        const buddy = currentBuddy;
        const chat = chats[buddy];
        chat.messages.push({ text: text, self: true });
        chat.pendingReplies++;
        renderChat();

        setTimeout(function() {
            const responses = buddyResponses[buddy];
            chat.pendingReplies--;
            chat.messages.push({ text: responses[chat.nextResponse++ % responses.length] });
            if (currentBuddy === buddy) renderChat();
        }, 1000 + Math.random() * 2000);
    }

    document.querySelectorAll('.buddy').forEach(button => {
        button.addEventListener('click', function() {
            if (this.classList.contains('offline')) {
                alert(this.dataset.buddy + ' is offline.\nAway message: "' + this.dataset.away + '"');
            } else {
                openChat(this.dataset.buddy);
            }
        });
    });

    $('aim-send').addEventListener('click', sendMessage);
    $('aim-input').addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.isComposing) sendMessage();
    });
    $('aim-close').addEventListener('click', () => { aimChat.style.display = 'none'; });
    $('aim-minimize').addEventListener('click', () => setMinimized(!aimChat.classList.contains('minimized')));

    let dragOffset = null;

    $('aim-titlebar').addEventListener('pointerdown', function(e) {
        if (e.target.closest('button')) return;
        const rect = aimChat.getBoundingClientRect();
        dragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    });
    document.addEventListener('pointermove', function(e) {
        if (dragOffset) moveChat(e.clientX - dragOffset.x, e.clientY - dragOffset.y);
    });
    document.addEventListener('pointerup', () => { dragOffset = null; });
    document.addEventListener('pointercancel', () => { dragOffset = null; });
    window.addEventListener('resize', function() {
        if (aimChat.style.top) moveChat(parseFloat(aimChat.style.left), parseFloat(aimChat.style.top));
    });
});
