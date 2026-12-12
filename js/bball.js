(() => {
    const canvas = document.getElementById('court');
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    // Draw at 2× resolution, then let the browser downsample for a sharper canvas.
    ctx.scale(2, 2);

    const byId = (id) => document.getElementById(id);
    const ui = {
        picker: byId('teamPicker'), options: byId('teamOptions'), start: byId('startGame'),
        overlay: byId('gameOverlay'), overlayTitle: byId('overlayTitle'), overlayText: byId('overlayText'),
        continue: byId('continueGame'), toast: byId('toast'), homeName: byId('homeName'), awayName: byId('awayName'),
        homeChip: byId('homeChip'), awayChip: byId('awayChip'), homeScore: byId('homeScore'), awayScore: byId('awayScore'),
        clock: byId('clock'), yourPoints: byId('yourPoints'), rivalPoints: byId('rivalPoints'), stamina: byId('staminaFill'),
        possession: byId('possessionText'), newMatch: byId('newMatch')
    };
    if (Object.values(ui).some((element) => !element)) return;

    const teams = [
        { name: 'COMETS', mark: 'C', color: '#7fd2ff' },
        { name: 'OUTLAWS', mark: 'O', color: '#ff815c' },
        { name: 'VOLTAGE', mark: 'V', color: '#e3da58' },
        { name: 'PEAKS', mark: 'P', color: '#d8c8ff' }
    ];
    const keys = new Set();
    const game = { team: null, rival: null, active: false, over: false, possession: 'home', x: 150, y: 260, teammate: { x: 300, y: 390 }, ballHandler: 'user', pass: null, awayPlayers: [{ x: 620, y: 235 }, { x: 720, y: 350 }], ball: null, scoreEffect: 0, scoreEffectTeam: 'home', scoreEffectDunk: false, scoreEffectHandler: 'user', blockTimer: 0, stealCooldown: 0, score: 0, rivalScore: 0, time: 90, stamina: 100, toastTime: 0, aiTime: 1.1, last: 0 };
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

    function announce(message) {
        ui.toast.textContent = message;
        ui.toast.classList.add('show');
        game.toastTime = 1.5;
    }
    function updateScore() {
        ui.homeScore.textContent = String(game.score).padStart(2, '0');
        ui.awayScore.textContent = String(game.rivalScore).padStart(2, '0');
        ui.yourPoints.textContent = String(game.score).padStart(2, '0');
        ui.rivalPoints.textContent = String(game.rivalScore).padStart(2, '0');
        ui.clock.textContent = `${Math.floor(game.time / 60)}:${String(Math.floor(game.time % 60)).padStart(2, '0')}`;
        ui.stamina.style.width = `${game.stamina}%`;
    }
    function endGame() {
        if (game.over) return;
        game.over = true;
        game.active = false;
        const won = game.score > game.rivalScore;
        ui.overlayTitle.textContent = game.score === game.rivalScore ? 'TIED UP!' : won ? 'YOU TAKE THE W!' : 'RIVAL WINS';
        ui.overlayText.textContent = `${game.team.name} ${game.score} — ${game.rivalScore} ${game.rival.name}`;
        ui.continue.innerHTML = 'PLAY AGAIN <span>→</span>';
        ui.continue.onclick = resetPicker;
        ui.overlay.classList.remove('hidden');
    }
    function startGame() {
        if (!game.team) return;
        game.rival = teams.filter((team) => team !== game.team)[Math.floor(Math.random() * (teams.length - 1))];
        game.active = true; game.over = false; game.x = 150; game.y = 260; game.score = 0; game.rivalScore = 0;
        game.time = 90; game.stamina = 100; game.aiTime = 1.1; game.ball = null; game.possession = 'home';
        game.awayPlayers = [{ x: 620, y: 235 }, { x: 720, y: 350 }]; game.teammate = { x: 300, y: 390 }; game.ballHandler = 'user'; game.pass = null;
        game.scoreEffect = 0; game.blockTimer = 0; game.stealCooldown = 0;
        ui.homeName.textContent = game.team.name; ui.awayName.textContent = game.rival.name;
        ui.homeChip.textContent = game.team.mark; ui.awayChip.textContent = game.rival.mark;
        ui.homeChip.style.background = game.team.color; ui.awayChip.style.background = game.rival.color;
        ui.picker.classList.add('hidden'); ui.overlay.classList.add('hidden');
        ui.possession.textContent = 'YOUR BALL · DRIVE TO THE HOOP AND SHOOT';
        updateScore(); announce('GO TO WORK!');
    }
    function resetPicker() {
        game.active = false; game.over = false; game.team = null;
        ui.picker.classList.remove('hidden'); ui.overlay.classList.add('hidden');
        ui.options.querySelectorAll('.team-option').forEach((button) => button.classList.remove('selected'));
        ui.start.disabled = true; ui.start.innerHTML = 'SELECT A TEAM <span>→</span>';
        ui.homeName.textContent = 'HOME'; ui.awayName.textContent = 'AWAY';
        ui.homeChip.textContent = '?'; ui.awayChip.textContent = '?';
        ui.homeScore.textContent = '00'; ui.awayScore.textContent = '00';
    }
    function shoot() {
        if (!game.active) return;
        if (game.possession === 'away') { defend(); return; }
        if (game.ball || game.pass) return;
        const shooter = game.ballHandler === 'teammate' ? game.teammate : game;
        const distance = Math.abs(835 - shooter.x);
        const three = distance > 255;
        const dunk = distance < 150;
        const defenders = game.awayPlayers.map((player, index) => ({ player, index, distance: Math.hypot(player.x - shooter.x, (player.y - shooter.y) * 0.22) })).sort((a, b) => a.distance - b.distance);
        const closest = defenders[0];
        const blocked = closest.distance < 48 && Math.random() < 0.36;
        const contestPenalty = closest.distance < 72 ? 0.2 : closest.distance < 115 ? 0.1 : 0;
        const chance = clamp((dunk ? 0.94 : distance < 230 ? 0.68 : three ? 0.38 : 0.2) - contestPenalty, 0.08, 0.96);
        game.ball = { team: 'home', shooter: game.ballHandler, startX: shooter.x, startY: 382 + (shooter.y - 260) * 0.1 - 44, elapsed: 0, scored: !blocked && Math.random() < chance, points: dunk ? 2 : three ? 3 : 2, dunk: dunk && !blocked, blocked, blockerIndex: closest.index };
        ui.possession.textContent = 'SHOT IN THE AIR…';
        if (dunk && !blocked) {
            announce('GO UP AND SLAM IT!');
            const court = document.querySelector('.court-wrap');
            court.classList.remove('dunk-shake'); void court.offsetWidth; court.classList.add('dunk-shake');
            window.setTimeout(() => court.classList.remove('dunk-shake'), 450);
        }
    }
    function passBall() {
        if (!game.active || game.possession !== 'home' || game.ball || game.pass) return;
        const fromTeammate = game.ballHandler === 'teammate';
        const from = fromTeammate ? game.teammate : game;
        const to = fromTeammate ? game : game.teammate;
        game.pass = {
            fromX: from.x + (fromTeammate ? -15 : 24),
            fromY: 382 + (from.y - 260) * 0.1 - 32,
            toX: to.x + (fromTeammate ? 24 : -15),
            toY: 382 + (to.y - 260) * 0.1 - 32,
            elapsed: 0,
            duration: 0.34,
            receiver: fromTeammate ? 'user' : 'teammate'
        };
        ui.possession.textContent = fromTeammate ? 'PASS BACK! YOU HAVE THE ROCK!' : 'PASSING TO YOUR TEAMMATE!';
    }
    function defend() {
        if (!game.active || game.possession !== 'away') return;
        if (!game.ball) {
            const carrier = game.awayPlayers[1];
            const distance = Math.hypot(game.x - carrier.x, (game.y - carrier.y) * 0.22);
            if (distance > 120) { announce('GET CLOSER TO STEAL!'); return; }
            const chance = distance < 62 ? 0.48 : 0.24;
            if (Math.random() < chance) {
                game.possession = 'home'; game.aiTime = 1.05;
                ui.possession.textContent = 'STEAL! YOUR BALL — TAKE IT TO THE RIM!';
                announce('POCKET PICKED! STEAL!');
            } else announce('THEY PROTECT THE ROCK!');
            game.blockTimer = 0.35;
            return;
        }
        const ball = game.ball;
        if (ball.team !== 'away' || ball.blockAttempted) return;
        ball.blockAttempted = true;
        game.blockTimer = 0.4;
        const carrier = game.awayPlayers[1];
        const distance = Math.hypot(game.x - carrier.x, (game.y - carrier.y) * 0.22);
        const inWindow = ball.elapsed >= 0.16 && ball.elapsed <= 0.52;
        if (distance < 118 && inWindow && Math.random() < clamp(0.88 - distance / 190, 0.35, 0.82)) {
            game.ball = null; game.possession = 'home'; game.aiTime = 1.05;
            ui.possession.textContent = 'BLOCKED! YOUR BALL — RUN THE FLOOR!';
            announce('DENIED! BIG BLOCK!');
        } else {
            if (distance < 135 && ball.scored && Math.random() < 0.45) ball.scored = false;
            announce(!inWindow ? 'TIME THE BLOCK!' : 'SHOT CONTESTED!');
        }
    }
    function resolveShot() {
        const ball = game.ball;
        if (!ball) return;
        if (ball.scored) {
            if (ball.team === 'home') game.score += ball.points;
            else game.rivalScore += ball.points;
            announce(ball.dunk ? 'BOOM! SLAM DUNK!' : ball.points === 3 ? 'FROM DOWNTOWN!' : ball.team === 'home' ? 'BUCKET!' : 'RIVAL SCORES!');
            game.scoreEffect = 1.05; game.scoreEffectTeam = ball.team; game.scoreEffectDunk = ball.dunk;
            game.scoreEffectHandler = ball.shooter || 'user';
            const scoreNode = ball.team === 'home' ? ui.homeScore : ui.awayScore;
            scoreNode.classList.remove('score-pop'); void scoreNode.offsetWidth; scoreNode.classList.add('score-pop');
            window.setTimeout(() => scoreNode.classList.remove('score-pop'), 650);
        } else announce(ball.blocked ? 'REJECTED! RIVAL BLOCKS IT!' : ball.team === 'home' ? 'OFF THE RIM — RIVAL BALL!' : 'RIVAL MISSES — YOUR BALL!');
        game.ball = null;
        game.possession = ball.team === 'home' ? 'away' : 'home';
        game.ballHandler = 'user';
        const carrier = game.awayPlayers[1];
        game.aiTime = game.possession === 'away' ? clamp((carrier.x - 225) / 140, 1, 4.1) : 1.05;
        ui.possession.textContent = game.possession === 'home' ? 'YOUR BALL · DRIVE TO THE HOOP AND SHOOT' : 'RIVAL BALL · GET READY TO SHOOT';
        updateScore();
        if (game.score >= 21 || game.rivalScore >= 21) endGame();
    }
    function renderCourt() {
        const w = 960, h = 520;
        const now = performance.now();
        const rimImpact = game.ball?.dunk && game.ball.elapsed > 0.38 && game.ball.elapsed < 0.72;
        const rimShake = rimImpact ? Math.sin(now / 17) * 5 : 0;
        ctx.clearRect(0, 0, w, h);
        const arena = ctx.createLinearGradient(0, 0, 0, 300);
        arena.addColorStop(0, '#100c2a'); arena.addColorStop(0.62, '#31205a'); arena.addColorStop(1, '#6e3268');
        ctx.fillStyle = arena; ctx.fillRect(0, 0, w, h);
        // Arena lights and blocky 90s-era crowd.
        for (let i = 0; i < 9; i++) {
            const x = 36 + i * 112;
            ctx.fillStyle = '#ffedaa'; ctx.fillRect(x, 35, 38, 7);
            ctx.fillStyle = '#fff4c1'; ctx.fillRect(x + 8, 42, 22, 3);
        }
        ctx.fillStyle = '#160f35'; ctx.fillRect(0, 82, w, 165);
        const crowd = ['#ff4fa3', '#ffd64d', '#54e6e8', '#f2f0e7', '#ff774d', '#9878ff'];
        for (let row = 0; row < 5; row++) {
            for (let col = 0; col < 64; col++) {
                const x = col * 16 + ((row % 2) * 8);
                const y = 101 + row * 25;
                const color = crowd[(col * 3 + row * 5) % crowd.length];
                ctx.fillStyle = '#09091c'; ctx.fillRect(x, y + 5, 11, 14);
                ctx.fillStyle = color; ctx.fillRect(x + 2, y + 4, 7, 10);
                ctx.fillStyle = '#e8b28e'; ctx.fillRect(x + 3, y, 5, 5);
                if ((col + row + Math.floor(now / 350)) % 9 === 0) {
                    ctx.fillStyle = '#fff6bc'; ctx.fillRect(x + 3, y - 2, 5, 3);
                }
            }
        }
        // Scrolling-style arena ribbon and arcade marquee.
        ctx.fillStyle = '#ff4fa3'; ctx.fillRect(0, 230, w, 8);
        ctx.fillStyle = '#261343'; ctx.fillRect(292, 103, 376, 39);
        ctx.strokeStyle = '#53f2ee'; ctx.lineWidth = 3; ctx.strokeRect(292, 103, 376, 39);
        ctx.textAlign = 'center'; ctx.font = '900 23px Impact, sans-serif';
        ctx.lineWidth = 4; ctx.strokeStyle = '#431449'; ctx.strokeText('ARCADE HOOPS', 480, 131);
        ctx.fillStyle = '#fff3a6'; ctx.fillText('ARCADE HOOPS', 480, 131);
        // Side-on hardwood, sideline, painted lane, and court markings.
        const wood = ctx.createLinearGradient(0, 250, 0, h);
        wood.addColorStop(0, '#eaa44f'); wood.addColorStop(1, '#a94e32');
        ctx.fillStyle = wood; ctx.fillRect(0, 250, w, h - 250);
        for (let y = 265; y < h; y += 34) {
            ctx.fillStyle = (y / 34) % 2 ? '#ffffff0b' : '#44203a18';
            ctx.fillRect(0, y, w, 17);
            ctx.strokeStyle = '#622c3538'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(0, y + 33); ctx.lineTo(w, y + 33); ctx.stroke();
        }
        ctx.fillStyle = '#63313b'; ctx.fillRect(0, 251, w, 10);
        ctx.strokeStyle = '#fff1cf'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 266); ctx.lineTo(w, 266); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(455, 386, 83, 82, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeRect(680, 289, 153, 187);
        ctx.beginPath(); ctx.ellipse(681, 382, 76, 92, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(28, 268); ctx.lineTo(28, 516); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w - 24, 268); ctx.lineTo(w - 24, 516); ctx.stroke();
        // Backboard, support, rim and net are drawn in profile at the right edge.
        ctx.fillStyle = '#353b66'; ctx.fillRect(858, 146, 13, 242);
        ctx.fillStyle = '#12132f'; ctx.fillRect(830, 376, 70, 15);
        ctx.fillStyle = '#f9f4df'; ctx.fillRect(846, 154, 12, 86);
        ctx.strokeStyle = '#3e2051'; ctx.lineWidth = 3; ctx.strokeRect(846, 154, 12, 86);
        ctx.strokeStyle = '#ff584b'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(805, 224 + rimShake); ctx.lineTo(846, 224 + rimShake); ctx.stroke();
        ctx.strokeStyle = '#fff0cf'; ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
            const nx = 808 + i * 6;
            ctx.beginPath(); ctx.moveTo(nx, 227 + rimShake); ctx.lineTo(813 + i * 3, 262 + rimShake); ctx.stroke();
        }
        // Mirrored far basket for the rival's possession.
        ctx.fillStyle = '#353b66'; ctx.fillRect(78, 146, 13, 242);
        ctx.fillStyle = '#12132f'; ctx.fillRect(60, 376, 70, 15);
        ctx.fillStyle = '#f9f4df'; ctx.fillRect(100, 154, 12, 86);
        ctx.strokeStyle = '#3e2051'; ctx.lineWidth = 3; ctx.strokeRect(100, 154, 12, 86);
        ctx.strokeStyle = '#ff584b'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(112, 224 + rimShake); ctx.lineTo(153, 224 + rimShake); ctx.stroke();
        ctx.strokeStyle = '#fff0cf'; ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
            const nx = 116 + i * 6;
            ctx.beginPath(); ctx.moveTo(nx, 227 + rimShake); ctx.lineTo(118 + i * 3, 262 + rimShake); ctx.stroke();
        }
        // Side-view player sprites: defenders, user, and a running/jumping animation.
        function playerSprite(x, ground, jersey, number, animation = 0, jump = 0, scale = 1, celebrate = false) {
            ctx.save(); ctx.translate(Math.round(x), Math.round(ground - jump)); ctx.scale(scale, scale);
            const stride = Math.sin(animation) * 7;
            ctx.fillStyle = '#24152a88'; ctx.beginPath(); ctx.ellipse(0, jump + 4, 27 + jump * 0.08, 7, 0, 0, Math.PI * 2); ctx.fill();
            // legs and high-top shoes
            ctx.strokeStyle = '#261b31'; ctx.lineWidth = 13; ctx.lineCap = 'square';
            ctx.beginPath(); ctx.moveTo(-8, -40); ctx.lineTo(-10 - stride, -5); ctx.moveTo(8, -40); ctx.lineTo(10 + stride, -5); ctx.stroke();
            ctx.strokeStyle = '#f4c294'; ctx.lineWidth = 7;
            ctx.beginPath(); ctx.moveTo(-8, -37); ctx.lineTo(-10 - stride, -7); ctx.moveTo(8, -37); ctx.lineTo(10 + stride, -7); ctx.stroke();
            ctx.fillStyle = '#fff1c4'; ctx.fillRect(-22 - stride, -8, 17, 8); ctx.fillRect(6 + stride, -8, 17, 8);
            // jersey and shorts with thick arcade outlines
            ctx.fillStyle = '#261536'; ctx.fillRect(-20, -84, 40, 47);
            ctx.fillStyle = jersey; ctx.fillRect(-17, -82, 34, 40);
            ctx.fillStyle = '#f7e7c6'; ctx.fillRect(-17, -47, 34, 9);
            ctx.fillStyle = '#261536'; ctx.fillRect(-17, -43, 34, 21);
            ctx.fillStyle = jersey; ctx.fillRect(-14, -41, 28, 15);
            // arms pump with the run cycle; arms rise during a dunk.
            ctx.strokeStyle = '#36213a'; ctx.lineWidth = 12; ctx.lineCap = 'square';
            if (celebrate) {
                ctx.beginPath(); ctx.moveTo(-15, -76); ctx.lineTo(-30, -101); ctx.lineTo(-32, -124); ctx.moveTo(15, -76); ctx.lineTo(30, -101); ctx.lineTo(32, -124); ctx.stroke();
                ctx.strokeStyle = '#d99570'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-32, -124); ctx.lineTo(-32, -134); ctx.moveTo(32, -124); ctx.lineTo(32, -134); ctx.stroke();
            } else if (jump > 20) {
                ctx.beginPath(); ctx.moveTo(15, -76); ctx.lineTo(24, -103); ctx.lineTo(20, -125); ctx.moveTo(-15, -76); ctx.lineTo(-23, -56); ctx.stroke();
                ctx.strokeStyle = '#d99570'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(20, -125); ctx.lineTo(21, -135); ctx.stroke();
            } else {
                ctx.beginPath(); ctx.moveTo(-15, -76); ctx.lineTo(-24, -58 + stride * 0.4); ctx.moveTo(15, -76); ctx.lineTo(24, -60 - stride * 0.4); ctx.stroke();
                ctx.strokeStyle = '#d99570'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-24, -58 + stride * 0.4); ctx.lineTo(-27, -50 + stride * 0.4); ctx.moveTo(24, -60 - stride * 0.4); ctx.lineTo(28, -52 - stride * 0.4); ctx.stroke();
            }
            // head, headband, jersey number, and hard-edged highlights
            ctx.fillStyle = '#34203b'; ctx.fillRect(-14, -111, 28, 29);
            ctx.fillStyle = '#d99570'; ctx.fillRect(-11, -108, 22, 23);
            ctx.fillStyle = '#fff1c4'; ctx.fillRect(-11, -113, 23, 5);
            ctx.fillStyle = '#23143a'; ctx.fillRect(2, -101, 3, 3);
            ctx.fillStyle = '#fff7df'; ctx.font = '900 16px Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(number, 0, -57);
            ctx.restore();
        }
        const userGround = 388 + (game.y - 260) * 0.1;
        const teammateGround = 388 + (game.teammate.y - 260) * 0.1;
        const away = game.awayPlayers;
        const awayDunk = game.ball?.team === 'away' && game.ball.dunk;
        const awayDunkProgress = awayDunk ? clamp(game.ball.elapsed / 0.72, 0, 1) : 0;
        const blockPhase = game.ball?.blocked ? clamp(game.ball.elapsed / 0.4, 0, 1) : 0;
        const away0Jump = game.ball?.team === 'home' && game.ball.blocked && game.ball.blockerIndex === 0 ? Math.sin(blockPhase * Math.PI) * 55 : 0;
        const rivalJump = game.ball?.team === 'home' && game.ball.blocked && game.ball.blockerIndex === 1
            ? Math.sin(blockPhase * Math.PI) * 55
            : awayDunk
            ? (awayDunkProgress < 0.72 ? Math.sin((awayDunkProgress / 0.72) * Math.PI / 2) * 105 : (1 - (awayDunkProgress - 0.72) / 0.28) * 105)
            : game.ball?.team === 'away' ? Math.sin(Math.PI * clamp(game.ball.elapsed / 0.72, 0, 1)) * 22 : 0;
        const awayShooterX = awayDunk ? away[1].x - (away[1].x - 130) * Math.min(0.75, awayDunkProgress * 0.82) : away[1].x;
        playerSprite(away[0].x, 388 + (away[0].y - 260) * 0.1, game.rival ? game.rival.color : '#ff4fa3', '2', now / 120, away0Jump, 0.92, game.scoreEffect > 0 && game.scoreEffectTeam === 'away');
        playerSprite(awayShooterX, 388 + (away[1].y - 260) * 0.1, game.rival ? game.rival.color : '#ff4fa3', '5', now / 145 + 1, rivalJump, 1.02, game.scoreEffect > 0 && game.scoreEffectTeam === 'away');
        const running = keys.size > 0 && game.active ? now / 55 : now / 210;
        const homeDunk = game.ball?.team === 'home' && game.ball.dunk;
        const dunkProgress = homeDunk ? clamp(game.ball.elapsed / 0.72, 0, 1) : 0;
        const dunkingTeammate = homeDunk && game.ball.shooter === 'teammate';
        const homeJump = game.blockTimer > 0 ? game.blockTimer * 130 : homeDunk ? (dunkProgress < 0.72 ? Math.sin((dunkProgress / 0.72) * Math.PI / 2) * 115 : (1 - (dunkProgress - 0.72) / 0.28) * 115) : game.ball?.team === 'home' ? Math.sin(Math.PI * clamp(game.ball.elapsed / 0.72, 0, 1)) * 20 : Math.max(0, Math.sin(now / 250)) * 2;
        const userDunkX = homeDunk && !dunkingTeammate ? game.x + (825 - game.x) * Math.min(0.75, dunkProgress * 0.82) : game.x;
        const teammateDunkX = dunkingTeammate ? game.teammate.x + (825 - game.teammate.x) * Math.min(0.75, dunkProgress * 0.82) : game.teammate.x;
        const teammateShot = game.ball?.team === 'home' && game.ball.shooter === 'teammate';
        const userJump = dunkingTeammate ? 0 : teammateShot ? Math.max(0, Math.sin(now / 250)) * 2 : homeJump;
        const teammateJump = dunkingTeammate ? homeJump : teammateShot ? Math.sin(Math.PI * clamp(game.ball.elapsed / 0.72, 0, 1)) * 20 : game.blockTimer > 0 && game.ballHandler === 'teammate' ? game.blockTimer * 130 : 0;
        playerSprite(userDunkX, userGround, game.team ? game.team.color : '#54e6e8', '1', running, userJump, 1.1, game.scoreEffect > 0 && game.scoreEffectTeam === 'home' && game.scoreEffectHandler === 'user');
        playerSprite(teammateDunkX, teammateGround, game.team ? game.team.color : '#54e6e8', '2', now / 165, teammateJump, 1.02, game.scoreEffect > 0 && game.scoreEffectTeam === 'home' && game.scoreEffectHandler === 'teammate');
        if (!game.ball && !game.pass && game.active) {
            const handler = game.ballHandler === 'teammate' ? game.teammate : game;
            const handlerGround = game.ballHandler === 'teammate' ? teammateGround : userGround;
            const carrier = game.possession === 'home'
                ? { x: handler.x + 27, ground: handlerGround }
                : { x: away[1].x - 24, ground: 388 + (away[1].y - 260) * 0.1 };
            const bounce = Math.abs(Math.sin(now / 100)) * 14;
            ctx.fillStyle = '#3b1e25'; ctx.beginPath(); ctx.arc(carrier.x, carrier.ground - 28 + bounce, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f0782d'; ctx.beginPath(); ctx.arc(carrier.x, carrier.ground - 28 + bounce, 9, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#321d2c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(carrier.x - 8, carrier.ground - 28 + bounce); ctx.lineTo(carrier.x + 8, carrier.ground - 28 + bounce); ctx.moveTo(carrier.x, carrier.ground - 36 + bounce); ctx.lineTo(carrier.x, carrier.ground - 20 + bounce); ctx.stroke();
        }
        if (game.pass) {
            const p = clamp(game.pass.elapsed / game.pass.duration, 0, 1);
            const px = game.pass.fromX + (game.pass.toX - game.pass.fromX) * p;
            const py = game.pass.fromY + (game.pass.toY - game.pass.fromY) * p - Math.sin(p * Math.PI) * 35;
            ctx.fillStyle = '#3b1e25'; ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f0782d'; ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#321d2c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px - 8, py); ctx.lineTo(px + 8, py); ctx.moveTo(px, py - 8); ctx.lineTo(px, py + 8); ctx.stroke();
        }
        if (game.ball) {
            const p = clamp(game.ball.elapsed / 0.72, 0, 1);
            const basketX = game.ball.team === 'home' ? 825 : 130;
            let bx = game.ball.startX + (basketX - game.ball.startX) * p;
            let by = game.ball.startY + (224 - game.ball.startY) * p - Math.sin(p * Math.PI) * (game.ball.dunk ? 122 : 158);
            if (game.ball.blocked && p > 0.34) {
                const blocker = game.awayPlayers[game.ball.blockerIndex];
                bx = blocker.x;
                by = 245 + Math.max(0, p - 0.42) * 220;
            }
            if (game.ball.dunk && p > 0.55) {
                bx = basketX;
                by = 205 + clamp((p - 0.55) / 0.45, 0, 1) * 58;
            }
            ctx.fillStyle = '#3b1e25'; ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f0782d'; ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#321d2c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx - 9, by); ctx.quadraticCurveTo(bx, by - 4, bx + 9, by); ctx.moveTo(bx, by - 9); ctx.quadraticCurveTo(bx - 4, by, bx, by + 9); ctx.stroke();
            if (game.ball.dunk && p > 0.28 && p < 0.9) {
                ctx.save(); ctx.textAlign = 'center'; ctx.font = '900 39px Impact, sans-serif'; ctx.lineWidth = 6;
                const boomX = game.ball.team === 'home' ? 823 : 136;
                const dunkWord = p < 0.58 ? 'SLAM!' : 'BOOM!';
                ctx.strokeStyle = '#371434'; ctx.strokeText(dunkWord, boomX, 118);
                ctx.fillStyle = '#fff36c'; ctx.shadowColor = '#ff4fa3'; ctx.shadowBlur = 18; ctx.fillText(dunkWord, boomX, 118); ctx.restore();
                if (p > 0.55 && p < 0.78) {
                    const pulse = 1 + Math.sin(now / 22) * 0.15;
                    ctx.save(); ctx.translate(basketX, 224); ctx.scale(pulse, pulse); ctx.strokeStyle = '#fff36c'; ctx.lineWidth = 4;
                    for (let i = 0; i < 12; i++) { const angle = i * Math.PI / 6; ctx.beginPath(); ctx.moveTo(Math.cos(angle) * 26, Math.sin(angle) * 20); ctx.lineTo(Math.cos(angle) * 55, Math.sin(angle) * 43); ctx.stroke(); }
                    ctx.restore();
                }
            }
            if (game.ball.blocked && p > 0.3 && p < 0.8) {
                ctx.save(); ctx.textAlign = 'center'; ctx.font = '900 31px Impact, sans-serif'; ctx.lineWidth = 5;
                ctx.strokeStyle = '#311239'; ctx.strokeText('REJECTED!', bx, by - 36);
                ctx.fillStyle = '#54e6e8'; ctx.shadowColor = '#54e6e8'; ctx.shadowBlur = 14; ctx.fillText('REJECTED!', bx, by - 36); ctx.restore();
            }
        }
        if (game.scoreEffect > 0) {
            const alpha = clamp(game.scoreEffect / 1.05, 0, 1);
            const flashX = game.scoreEffectTeam === 'home' ? 825 : 130;
            ctx.save(); ctx.globalAlpha = alpha * 0.8;
            ctx.strokeStyle = game.scoreEffectDunk ? '#fff36c' : '#54e6e8'; ctx.lineWidth = game.scoreEffectDunk ? 7 : 4;
            ctx.beginPath(); ctx.ellipse(flashX, 224, 27 + (1 - alpha) * 28, 23 + (1 - alpha) * 20, 0, 0, Math.PI * 2); ctx.stroke();
            for (let i = 0; i < 16; i++) {
                const angle = i * Math.PI / 8 + now / 350;
                const radius = 44 + (1 - alpha) * 38;
                const sx = flashX + Math.cos(angle) * radius, sy = 224 + Math.sin(angle) * radius * 0.72;
                ctx.fillStyle = i % 2 ? '#ff55ad' : '#fff36c'; ctx.fillRect(sx, sy, 8, 8);
            }
            ctx.restore();
        }
    }
    function frame(now) {
        const dt = Math.min(0.04, Math.max(0, (now - (game.last || now)) / 1000));
        game.last = now;
        if (game.active) {
            game.time = Math.max(0, game.time - dt);
            const sprint = keys.has('Shift') && game.stamina > 0;
            const speed = sprint ? 230 : 155;
            let dx = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
            let dy = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0);
            const length = Math.hypot(dx, dy) || 1;
            game.x = clamp(game.x + dx / length * speed * dt, 75, 790);
            game.y = clamp(game.y + dy / length * speed * dt, 75, 445);
            game.stamina = sprint ? Math.max(0, game.stamina - 33 * dt) : Math.min(100, game.stamina + 15 * dt);
            const away = game.awayPlayers;
            if (game.possession === 'home') {
                const handler = game.ballHandler === 'teammate' ? game.teammate : game;
                away.forEach((defender, index) => {
                    const targetX = clamp(handler.x + 28 + index * 32, 180, 805);
                    const targetY = clamp(handler.y + (index ? 82 : -70), 85, 430);
                    const follow = Math.min(1, dt * (index ? 1.25 : 1.55));
                    defender.x += (targetX - defender.x) * follow;
                    defender.y += (targetY - defender.y) * follow;
                });
                if (game.ballHandler === 'user' && !game.pass) {
                    const targetX = clamp(game.x + 130, 210, 735);
                    const targetY = clamp(game.y + (game.y < 300 ? 135 : -135), 85, 430);
                    const follow = Math.min(1, dt * 0.9);
                    game.teammate.x += (targetX - game.teammate.x) * follow;
                    game.teammate.y += (targetY - game.teammate.y) * follow;
                }
            } else if (!game.ball) {
                const carrier = away[1];
                carrier.x = Math.max(180, carrier.x - 140 * dt);
                carrier.y += (game.y - carrier.y) * Math.min(1, dt * 0.55);
                away[0].x += (carrier.x + 75 - away[0].x) * Math.min(1, dt * 1.1);
                away[0].y += (carrier.y - 65 - away[0].y) * Math.min(1, dt * 0.8);
            }
            if (game.pass) {
                game.pass.elapsed += dt;
                if (game.pass.elapsed >= game.pass.duration) {
                    game.ballHandler = game.pass.receiver;
                    game.pass = null;
                    ui.possession.textContent = game.ballHandler === 'teammate' ? 'TEAMMATE HAS IT · PRESS SPACE TO SHOOT OR M TO GET IT BACK' : 'YOUR BALL · DRIVE, SHOOT, OR PASS';
                    announce(game.ballHandler === 'teammate' ? 'CATCH! TEAMMATE HAS THE BALL!' : 'GIVE AND GO! BALL BACK TO YOU!');
                }
            }
            if (game.ball) {
                game.ball.elapsed += dt;
                if (game.ball.elapsed >= 0.72) resolveShot();
            }
            game.stealCooldown = Math.max(0, game.stealCooldown - dt);
            if (game.possession === 'home' && !game.ball && !game.pass && game.stealCooldown === 0) {
                const handler = game.ballHandler === 'teammate' ? game.teammate : game;
                const nearestDefender = Math.min(...away.map((defender) => Math.hypot(defender.x - handler.x, (defender.y - handler.y) * 0.22)));
                if (nearestDefender < 42) {
                    game.stealCooldown = 1.15;
                    if (Math.random() < 0.2) {
                        game.possession = 'away'; game.ballHandler = 'user';
                        game.aiTime = clamp((away[1].x - 225) / 140, 1, 4.1);
                        ui.possession.textContent = 'RIVAL STEALS IT! PRESS SPACE TO GET IT BACK!';
                        announce('POCKET PICKED! RIVAL STEAL!');
                    }
                }
            }
            if (game.possession === 'away' && !game.ball) {
                game.aiTime -= dt;
                if (game.aiTime <= 0) {
                    const carrier = away[1];
                    const distance = Math.abs(carrier.x - 130);
                    const dunk = distance < 150;
                    const closeContest = Math.hypot(game.x - carrier.x, game.y - carrier.y) < 105;
                    const chance = clamp((dunk ? 0.9 : 0.52) - (closeContest ? 0.22 : 0), 0.18, 0.9);
                    game.ball = { team: 'away', startX: carrier.x, startY: 388 + (carrier.y - 260) * 0.1 - 44, elapsed: 0, scored: Math.random() < chance, points: dunk ? 2 : 2, dunk };
                    ui.possession.textContent = 'RIVAL GOES UP FOR THE SHOT!';
                    announce('RIVAL SHOOTS!');
                    if (dunk) {
                        const court = document.querySelector('.court-wrap');
                        court.classList.remove('dunk-shake'); void court.offsetWidth; court.classList.add('dunk-shake');
                        window.setTimeout(() => court.classList.remove('dunk-shake'), 450);
                    }
                }
            }
            if (game.scoreEffect > 0) game.scoreEffect = Math.max(0, game.scoreEffect - dt);
            if (game.blockTimer > 0) game.blockTimer = Math.max(0, game.blockTimer - dt);
            updateScore();
            if (game.time <= 0) endGame();
        }
        if (game.toastTime > 0 && (game.toastTime -= dt) <= 0) ui.toast.classList.remove('show');
        renderCourt();
        requestAnimationFrame(frame);
    }

    teams.forEach((team) => {
        const button = document.createElement('button');
        button.className = 'team-option'; button.type = 'button';
        button.innerHTML = `<span class="option-mark" style="background:${team.color}">${team.mark}</span><b>${team.name}</b>`;
        button.addEventListener('click', () => {
            ui.options.querySelectorAll('.team-option').forEach((item) => item.classList.remove('selected'));
            button.classList.add('selected'); game.team = team;
            ui.start.disabled = false; ui.start.innerHTML = `RUN WITH ${team.name} <span>→</span>`;
        });
        ui.options.appendChild(button);
    });
    ui.start.addEventListener('click', startGame);
    ui.newMatch.addEventListener('click', resetPicker);
    ui.continue.addEventListener('click', resetPicker);
    window.addEventListener('keydown', (event) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
        const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
        keys.add(key);
        if ((event.code === 'Space' || event.key === ' ') && !event.repeat) shoot();
        if (key === 'm' && !event.repeat) passBall();
    });
    window.addEventListener('keyup', (event) => keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key));
    window.addEventListener('blur', () => keys.clear());
    document.querySelectorAll('[data-key]').forEach((button) => {
        const key = button.dataset.key;
        const release = (event) => { event.preventDefault(); keys.delete(key); };
        button.addEventListener('pointerdown', (event) => {
            event.preventDefault(); keys.add(key);
            if (key === 'Space') shoot();
            if (key === 'm') passBall();
        });
        button.addEventListener('pointerup', release);
        button.addEventListener('pointercancel', release);
        button.addEventListener('pointerleave', release);
    });
    updateScore();
    renderCourt();
    requestAnimationFrame(frame);
})();
