/**
 * Nocturne 2027 — Full-Page Vertical Story Controller.
 * Manages the unfolding SVG envelope, cursive handwriting typewriter,
 * signature spark, alternating wishes timeline with luminous S-curve ribbon,
 * and heart reactions.
 */

import { sendDedicationHeart } from './supabaseClient.js';

export class StoryController {
  constructor(host) {
    this.host = host;
    this.storyShowCountdown = false;
    this.heartSentForSlug = new Set();

    // Handwriting & scroll observers
    this.typeTimer = null;
    this.letterDelay = null;
    this.signatureDelay = null;
    this.fullLetterText = '';
    this.storyObservers = [];
    this.ribbonResizeHandler = null;
    this.ribbonRaf = null;

    this.el = {
      storyLanding: document.getElementById('story-landing'),
      storyHeadline: document.getElementById('story-headline'),
      storyRecipient: document.getElementById('story-recipient'),
      storyCountdownWrap: document.getElementById('story-countdown-wrap'),
      storyTimer: document.getElementById('story-timer'),
      btnReadLetter: document.getElementById('btn-read-letter'),
      storyLetterSection: document.getElementById('story-letter-section'),
      storyEnvelopeSvg: document.getElementById('story-envelope-svg'),
      storySalutation: document.getElementById('story-salutation'),
      storyTypewriter: document.getElementById('story-typewriter'),
      typewriterCursor: document.getElementById('typewriter-cursor'),
      btnSkipTyping: document.getElementById('btn-skip-typing'),
      storySignatureWrap: document.getElementById('story-signature-wrap'),
      storySignature: document.getElementById('story-signature'),
      signatureSpark: document.getElementById('signature-spark'),
      btnSendHeart: document.getElementById('btn-send-heart'),
      landHeartsCount: document.getElementById('land-hearts-count'),
      storyWishesSection: document.getElementById('story-wishes-section'),
      wishesTimelineWrap: document.getElementById('wishes-timeline-wrap'),
      timelineRibbonSvg: document.getElementById('timeline-ribbon-svg'),
      ribbonGlowPath: document.getElementById('ribbon-glow-path'),
      ribbonCorePath: document.getElementById('ribbon-core-path'),
      wishesTimeline: document.getElementById('wishes-timeline'),
      btnCreateOwn: document.getElementById('btn-create-own'),
      btnStoryHome: document.getElementById('btn-story-home'),
    };

    this.initControls();
  }

  initControls() {
    this.el.btnReadLetter.addEventListener('click', () => {
      this.el.storyLetterSection.scrollIntoView({ block: 'start' });
      const target = this.el.btnSkipTyping.hidden ? this.el.storySalutation : this.el.btnSkipTyping;
      target.focus({ preventScroll: true });
    });
    this.el.btnSkipTyping.addEventListener('click', () => {
      this.finishTypingNow();
      this.el.storySalutation.focus({ preventScroll: true });
    });
    this.el.btnSendHeart.addEventListener('click', () => this.handleSendHeart());
    this.el.btnCreateOwn.addEventListener('click', () => this.host.startNewDedication());
    this.el.btnStoryHome.addEventListener('click', () => this.scrollToGreeting());
  }

  exitStoryMode() {
    clearTimeout(this.letterDelay);
    clearTimeout(this.signatureDelay);
    cancelAnimationFrame(this.ribbonRaf);
    cancelAnimationFrame(this.typeTimer);
    this.typeTimer = null;
    this.storyObservers.forEach((o) => o.disconnect());
    this.storyObservers = [];
    if (this.ribbonResizeHandler) {
      window.removeEventListener('resize', this.ribbonResizeHandler);
      this.ribbonResizeHandler = null;
    }
    this.el.storyLanding.hidden = true;
    document.body.classList.remove('story-mode');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  scrollToGreeting() {
    if (this.el.storyLanding.hidden) return false;
    window.scrollTo({ top: 0 });
    this.el.storyHeadline.focus({ preventScroll: true });
    return true;
  }

  setCountdownText(text) {
    this.el.storyTimer.textContent = text;
  }

  onMidnightReached() {
    const activeDedication = this.host.getActiveDedication();
    this.el.storyCountdownWrap.hidden = true;
    this.el.storyHeadline.textContent = activeDedication?.headline || 'Feliz Año Nuevo 2027';
    this.storyShowCountdown = false;
  }

  showStoryLanding(dedication, { showCountdown = false } = {}) {
    this.host.closeAllDrawers({ restoreFocus: false });
    this.host.cancelUnlock();
    this.host.setActiveDedication(dedication);
    this.host.setServerOffset(dedication.server_now ? Date.parse(dedication.server_now) - Date.now() : 0);
    this.storyShowCountdown = Boolean(showCountdown);
    this.host.hideAllOverlays();
    this.exitStoryMode();
    this.host.setNeonViewClass(false);

    document.body.classList.add('story-mode');
    this.el.storyLanding.hidden = false;

    this.el.storyHeadline.textContent = showCountdown
      ? (dedication.pre_greeting || 'Feliz Año Nuevo anticipado')
      : (dedication.headline || 'Feliz Año Nuevo 2027');
    this.el.storyRecipient.textContent = dedication.recipient_name;
    this.el.storyCountdownWrap.hidden = !showCountdown;

    // Reset envelope & handwriting state
    this.el.storyEnvelopeSvg.classList.remove('is-open');
    this.el.storySalutation.textContent = `Para ${dedication.recipient_name},`;
    this.el.storySalutation.classList.remove('visible');
    this.fullLetterText = dedication.letter_body || '';
    this.el.storyTypewriter.textContent = '';
    this.el.typewriterCursor.classList.remove('done');
    this.el.btnSkipTyping.hidden = false;
    this.el.storySignature.textContent = `— ${dedication.sender_name}`;
    this.el.storySignatureWrap.classList.remove('visible', 'is-sparked');
    this.el.landHeartsCount.textContent = String(dedication.hearts || 0);
    this.el.btnSendHeart.classList.toggle('is-sent', this.heartSentForSlug.has(dedication.slug));

    // Render alternating wishes timeline
    const wishes = Array.isArray(dedication.wishes) ? dedication.wishes.filter(Boolean) : [];
    if (wishes.length > 0) {
      this.el.storyWishesSection.hidden = false;
      this.el.wishesTimeline.innerHTML = '';
      wishes.forEach((text, idx) => {
        const li = document.createElement('li');
        li.className = `wish-node ${idx % 2 === 0 ? 'is-left' : 'is-right'}`;
        const dot = document.createElement('span');
        dot.className = 'wish-node-dot';
        dot.setAttribute('aria-hidden', 'true');
        const p = document.createElement('p');
        p.className = 'wish-node-text';
        p.textContent = text;
        li.append(dot, p);
        this.el.wishesTimeline.appendChild(li);
      });
    } else {
      this.el.storyWishesSection.hidden = true;
    }

    this.host.updateCountdown();
    this.setupStoryObservers(wishes.length > 0);
  }

  setupStoryObservers(hasWishes) {
    let letterStarted = false;

    const envObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !letterStarted && !this.el.btnSkipTyping.hidden) {
            letterStarted = true;
            this.el.storyEnvelopeSvg.classList.add('is-open');
            this.letterDelay = setTimeout(() => {
              this.el.storySalutation.classList.add('visible');
              this.startCursiveTypewriter(this.fullLetterText);
            }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 950);
            envObserver.disconnect();
          }
        });
      },
      { threshold: 0.25 }
    );
    envObserver.observe(this.el.storyLetterSection);
    this.storyObservers.push(envObserver);

    if (hasWishes) {
      const nodeObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible');
              nodeObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.18 }
      );
      this.el.wishesTimeline.querySelectorAll('.wish-node').forEach((n) => nodeObserver.observe(n));
      this.storyObservers.push(nodeObserver);

      // Compute & draw glowing S-curve ribbon connecting left/right nodes
      this.ribbonRaf = requestAnimationFrame(() => this.drawTimelineRibbon(false));
      const ribbonObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              this.drawTimelineRibbon(true);
              ribbonObserver.disconnect();
            }
          });
        },
        { threshold: 0.1 }
      );
      ribbonObserver.observe(this.el.storyWishesSection);
      this.storyObservers.push(ribbonObserver);

      this.ribbonResizeHandler = () => {
        cancelAnimationFrame(this.ribbonRaf);
        this.ribbonRaf = requestAnimationFrame(() => this.drawTimelineRibbon(true));
      };
      window.addEventListener('resize', this.ribbonResizeHandler);
    }
  }

  startCursiveTypewriter(text) {
    cancelAnimationFrame(this.typeTimer);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !text) {
      this.finishTypingNow();
      return;
    }
    this.el.btnSkipTyping.hidden = false;
    this.el.typewriterCursor.classList.remove('done');
    const duration = Math.min(9000, Math.max(2400, text.length * 42));
    const start = performance.now();
    const letters = Array.from(text);
    let shown = 0;
    const type = (now) => {
      const count = Math.floor((now - start) * letters.length / duration);
      if (count >= letters.length) return this.finishTypingNow();
      if (count > shown) {
        this.el.storyTypewriter.append(letters.slice(shown, count).join(''));
        shown = count;
      }
      this.typeTimer = requestAnimationFrame(type);
    };
    this.typeTimer = requestAnimationFrame(type);
  }

  finishTypingNow() {
    clearTimeout(this.letterDelay);
    this.el.storyEnvelopeSvg.classList.add('is-open');
    this.el.storySalutation.classList.add('visible');
    cancelAnimationFrame(this.typeTimer);
    this.typeTimer = null;
    this.el.storyTypewriter.textContent = this.fullLetterText;
    this.el.typewriterCursor.classList.add('done');
    this.el.btnSkipTyping.hidden = true;

    // Reveal signature + spark burst flare + real canvas sparks!
    if (!this.el.storySignatureWrap.classList.contains('visible')) {
      this.el.storySignatureWrap.classList.add('visible');
      this.signatureDelay = setTimeout(() => {
        this.el.storySignatureWrap.classList.add('is-sparked');
        const rect = this.el.signatureSpark.getBoundingClientRect();
        this.host.onSignatureSpark(rect.left + rect.width / 2, rect.top + rect.height / 2);
      }, 360);
    }
  }

  drawTimelineRibbon(animateDraw = true) {
    const wrap = this.el.wishesTimelineWrap;
    const svg = this.el.timelineRibbonSvg;
    if (getComputedStyle(svg).display === 'none') return;
    const ol = this.el.wishesTimeline;
    const nodes = Array.from(ol.querySelectorAll('.wish-node'));
    if (nodes.length < 2) {
      this.el.ribbonGlowPath.setAttribute('d', '');
      this.el.ribbonCorePath.setAttribute('d', '');
      return;
    }

    const w = Math.max(1, Math.round(wrap.clientWidth));
    const h = Math.max(1, Math.round(wrap.clientHeight));
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const baseX = ol.offsetLeft;
    const baseY = ol.offsetTop;
    const pts = nodes.map((node, i) => {
      const y = baseY + node.offsetTop + node.offsetHeight / 2;
      const x = baseX + (i % 2 === 0 ? node.offsetLeft + node.offsetWidth : node.offsetLeft);
      return { x, y };
    });

    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const midY = (prev.y + curr.y) / 2;
      d += ` C ${prev.x.toFixed(1)} ${midY.toFixed(1)}, ${curr.x.toFixed(1)} ${midY.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }

    this.el.ribbonGlowPath.setAttribute('d', d);
    this.el.ribbonCorePath.setAttribute('d', d);

    const len = this.el.ribbonCorePath.getTotalLength();
    this.el.ribbonCorePath.style.strokeDasharray = `${len}`;
    if (animateDraw) {
      requestAnimationFrame(() => {
        this.el.ribbonCorePath.style.strokeDashoffset = '0';
      });
    } else {
      this.el.ribbonCorePath.style.strokeDashoffset = `${len}`;
    }
  }

  async handleSendHeart() {
    const active = this.host.getActiveDedication();
    if (!active) return;
    const slug = active.slug;
    if (this.heartSentForSlug.has(slug)) {
      this.host.onQuickHeart();
      return;
    }
    this.heartSentForSlug.add(slug);
    this.el.btnSendHeart.classList.add('is-sent');
    this.host.onQuickHeart();
    try {
      const updated = await sendDedicationHeart(slug);
      const current = this.host.getActiveDedication();
      if (current?.slug !== slug) return;
      current.hearts = updated;
      this.el.landHeartsCount.textContent = String(updated);
    } catch (_) {
      this.heartSentForSlug.delete(slug);
      if (this.host.getActiveDedication()?.slug !== slug) return;
      this.el.btnSendHeart.classList.remove('is-sent');
      this.host.showToast('No se pudo enviar el corazón');
    }
  }
}
