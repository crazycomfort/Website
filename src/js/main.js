import "./google-reviews.js";

// Google Ads "Calls from website" conversion label (the segment after AW-17839379589/).
// A full AW-17839379589/LABEL value is also accepted.
// An empty value skips the phone_conversion_number config below.
const WEBSITE_CALL_CONVERSION_LABEL = 'qQVLCJWMyLYdEIWpvbpC';

// Matches Google's snippet and the on-page call links. The lime top bar
// renders this as "832-403-7466", sometimes with a phone emoji.
const WEBSITE_CALL_PHONE_NUMBER = '832-403-7466';

// GA4 measurement id. Events that omit send_to are delivered to every gtag
// config on the page, including the website-call conversion label above.
const GA4_MEASUREMENT_ID = 'G-NL2HPX23K3';

function websiteCallSendTo(label) {
    let value = String(label || '').trim();
    if (!value) return '';
    const prefix = 'AW-17839379589/';
    if (value.startsWith(prefix)) value = value.slice(prefix.length).trim();
    if (!value) return '';
    return prefix + value;
}

function initWebsiteCallConversion() {
    const sendTo = websiteCallSendTo(WEBSITE_CALL_CONVERSION_LABEL);
    if (!sendTo || typeof gtag !== 'function') return;
    gtag('config', sendTo, {
        phone_conversion_number: WEBSITE_CALL_PHONE_NUMBER
    });
}

// Name the GA4 destination so the event is not also sent to the website-call
// conversion label. Ads call tracking stays on the config above.
function trackGa4Event(eventName, params) {
    if (typeof gtag !== 'function') return;
    gtag('event', eventName, Object.assign({}, params, {
        send_to: GA4_MEASUREMENT_ID
    }));
}

// GA4 only. This does not send the Ads form conversion or the website-call label.
function initPhoneClickTracking() {
    document.addEventListener('click', function(event) {
        const target = event.target;
        if (!target || typeof target.closest !== 'function') return;
        const link = target.closest('a[href^="tel:"]');
        if (!link) return;
        const href = link.getAttribute('href') || '';
        try {
            trackGa4Event('phone_click', {
                event_category: 'Contact',
                event_label: href,
                link_url: href
            });
        } catch (err) {
            // A tracking failure must not block the call.
        }
    }, true);
}

initWebsiteCallConversion();
initPhoneClickTracking();

// GA4 only. No Google Ads conversion label exists for online booking, and
// trackGa4Event names the GA4 destination so this click is not counted as a
// website call.
function initBookOnlineTracking() {
    document.addEventListener('click', function(event) {
        const target = event.target;
        if (!target || typeof target.closest !== 'function') return;
        const link = target.closest('a[data-track="book-online"]');
        if (!link) return;
        try {
            trackGa4Event('book_online_click', {
                event_category: 'Booking',
                event_label: link.getAttribute('data-book-label') || 'Book Online',
                link_url: link.href
            });
        } catch (err) {
            // A tracking failure must not block booking.
        }
    }, true);
}

initBookOnlineTracking();

// Hide the mobile book bar while it would cover the form's submit button.
function initBookBarClearance() {
    const bar = document.querySelector('.book-bar');
    const submit = document.querySelector('form button[type="submit"]');
    if (!bar || !submit) return;

    const watch = function() {
        const barRect = bar.getBoundingClientRect();
        if (barRect.height === 0) {
            bar.classList.remove('book-bar--yield');
            return;
        }
        const buttonRect = submit.getBoundingClientRect();
        const overlaps = buttonRect.width > 0
            && buttonRect.bottom > barRect.top - 12
            && buttonRect.top < barRect.bottom
            && buttonRect.bottom > 0
            && buttonRect.top < window.innerHeight;
        bar.classList.toggle('book-bar--yield', overlaps);
    };

    window.addEventListener('scroll', watch, { passive: true });
    window.addEventListener('resize', watch);
    watch();
}

// Homepage phones: keep the bottom bar tucked away while the hero buttons are on screen.
function initHeroBookBar() {
    if (!document.body.classList.contains('home-park')) return;
    var bar = document.querySelector('.book-bar');
    var actions = document.querySelector('.park-hero .park-hero-actions');
    if (!bar || !actions || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            bar.classList.toggle('book-bar--hero', entry.isIntersecting);
        });
    }, { threshold: 0 });
    io.observe(actions);
}

const HCP_BOOKING_URL = 'https://book.housecallpro.com/book/CrazyComfort/f81d5ca01b9c4621a3a4f261954ac6ac?v2=true';

function ensureBookBar() {
    var href = requestServiceHref();
    var bar = document.querySelector('.book-bar');
    if (!bar) {
        bar = document.createElement('nav');
        bar.className = 'book-bar';
        if (document.body.classList.contains('home-park') && window.scrollY < 200) bar.classList.add('book-bar--hero');
        document.body.appendChild(bar);
    }
    bar.setAttribute('aria-label', 'Call or request service');
    if (!bar.querySelector('.book-bar-call')) {
        var call = document.createElement('a');
        call.className = 'book-bar-call';
        call.href = 'tel:832-403-7466';
        call.textContent = 'Call';
        bar.insertBefore(call, bar.firstChild);
    }
    bar.querySelectorAll('.book-bar-book').forEach(function (node) { node.remove(); });
    var request = bar.querySelector('.book-bar-request');
    if (!request) {
        request = document.createElement('a');
        request.className = 'book-bar-request';
        bar.appendChild(request);
    }
    request.href = href;
    request.textContent = 'Request Service';
    document.body.classList.add('has-book-bar');
}

function isFaqHeading(text) {
    return /\b(faq|faqs|questions)\b/i.test(text || '');
}

function initSectionFolds() {
    if (!document.body.classList.contains('cc-collapse')) return;
    if (document.body.classList.contains('lp-light')) return;
    document.querySelectorAll('main .homepage-section').forEach(function (section) {
        if (section.querySelector('form, details, .cc-fold')) return;
        var container = section.querySelector('.container') || section;
        var heading = container.querySelector('h2, h3');
        if (!heading || !isFaqHeading(heading.textContent)) return;
        var details = document.createElement('details');
        details.className = 'cc-fold';
        var summary = document.createElement('summary');
        summary.appendChild(heading);
        details.appendChild(summary);
        while (container.firstChild) details.appendChild(container.firstChild);
        container.appendChild(details);
    });
}

function heroTrustRow(hero) {
    var rows = hero.querySelectorAll('div');
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var spans = row.querySelectorAll(':scope > span');
        if (spans.length < 2) continue;
        var blob = row.textContent || '';
        if (/licensed/i.test(blob) && /fast local|woman-owned|trip fee|photo/i.test(blob)) return row;
    }
    return null;
}

function skylineBand() {
    var img = document.createElement('img');
    img.className = 'park-skyline';
    img.alt = '';
    img.width = 1600;
    img.height = 347;
    img.decoding = 'async';
    img.src = '/assets/images/brand/skyline-trim-1600.png';
    img.srcset = '/assets/images/brand/skyline-trim-800.webp 800w, /assets/images/brand/skyline-trim-1600.webp 1600w, /assets/images/brand/skyline-trim-3200.webp 3200w';
    img.sizes = '100vw';
    img.setAttribute('aria-hidden', 'true');
    return img;
}

function initWrapChrome() {
    if (!document.body || !document.body.classList.contains('site-brand')) return;
    if (!document.querySelector('link[data-cc-fonts]')) {
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.setAttribute('data-cc-fonts', '');
        link.href = 'https://fonts.googleapis.com/css2?family=Lilita+One&family=Nunito:wght@400;600;700;800&display=swap';
        document.head.appendChild(link);
    }
    var adPage = document.body.classList.contains('lp-light') || document.body.classList.contains('hc-page');
    if (adPage) return;
    var hero = document.querySelector('.hero-new') || document.querySelector('main .homepage-section');
    if (hero && !document.querySelector('.cc-trust')) {
        var trust = document.createElement('ul');
        trust.className = 'cc-trust';
        var items = ['Licensed & insured', 'Upfront pricing', 'Photo-documented service', 'TACLA00048090C'];
        var local = heroTrustRow(hero);
        if (local) {
            local.querySelectorAll(':scope > span').forEach(function (span) {
                var text = span.textContent.replace(/[✓✔]/g, '').replace(/\s+/g, ' ').trim();
                if (!text || /licensed\s*&\s*insured/i.test(text)) return;
                if (/photo/i.test(text) || /upfront|flat-rate pricing/i.test(text)) return;
                if (/trip fee|trip charge|no extra trip|no trip|fast local|same-day|same day|24\/7|emergency only|respond fast/i.test(text)) return;
                if (items.indexOf(text) === -1) items.push(text);
            });
            local.replaceWith(trust);
        } else {
            var actions = hero.querySelector('.cta-buttons, .page-contact, .lp-actions');
            var heading = hero.querySelector('h1, .section-title, .homepage-headline');
            if (actions && actions.parentNode) actions.parentNode.insertBefore(trust, actions.nextSibling);
            else if (heading && heading.parentNode) heading.parentNode.insertBefore(trust, heading.nextSibling);
            else (hero.querySelector('.container') || hero).appendChild(trust);
        }
        trust.innerHTML = items.map(function (item) {
            return '<li>' + item.replace(/&/g, '&amp;') + '</li>';
        }).join('');
    }
    if (!document.body.classList.contains('home-park')) {
        var bandHost = document.querySelector('main > .homepage-section') || document.querySelector('main > section');
        if (bandHost && !bandHost.querySelector('.park-skyline') && !document.querySelector('main > .park-skyline')) {
            var band = skylineBand();
            var display = window.getComputedStyle(bandHost).display;
            if (display === 'flex' || display === 'inline-flex' || display === 'grid') {
                bandHost.parentNode.insertBefore(band, bandHost);
                bandHost.style.paddingTop = '2rem';
            } else {
                bandHost.insertBefore(band, bandHost.firstChild);
                var pad = window.getComputedStyle(bandHost);
                var padL = parseFloat(pad.paddingLeft) || 0;
                var padR = parseFloat(pad.paddingRight) || 0;
                if (padL || padR) {
                    band.style.marginLeft = (-padL) + 'px';
                    band.style.width = 'calc(100% + ' + (padL + padR) + 'px)';
                }
            }
        }
    }
    var footer = document.querySelector('footer');
    if (!footer) return;
    if (!footer.querySelector('.park-skyline')) footer.insertBefore(skylineBand(), footer.firstChild);
    var footerSection = footer.querySelector('.footer-section');
    if (footerSection && !footer.querySelector('.footer-brand-logo')) {
        var picture = document.createElement('picture');
        var source = document.createElement('source');
        source.type = 'image/webp';
        source.srcset = '/assets/images/brand/wordmark.webp';
        var logo = document.createElement('img');
        logo.className = 'footer-brand-logo';
        logo.src = '/assets/images/brand/wordmark.png';
        logo.alt = 'Crazy Comfort Heating & Cooling';
        logo.width = 933;
        logo.height = 660;
        logo.decoding = 'async';
        logo.loading = 'lazy';
        picture.appendChild(source);
        picture.appendChild(logo);
        footerSection.insertBefore(picture, footerSection.firstChild);
    }
    if (!document.querySelector('.cc-book-prompt')) {
        var prompt = document.createElement('section');
        prompt.className = 'cc-book-prompt';
        prompt.innerHTML = '<div><h2>Book with Crazy Comfort</h2><p>Pick a time, or call 832-403-7466.</p>'
            + '<a href="' + HCP_BOOKING_URL + '" data-track="book-online" data-book-label="Wrap booking prompt" target="_blank" rel="noopener noreferrer">Book Online</a>'
            + '<a class="cc-cta-call" href="tel:832-403-7466">Call 832-403-7466</a></div>';
        footer.parentNode.insertBefore(prompt, footer);
    }
}

function ensureHeaderPhone() {
    // The number already lives in the lime top bar. Do not repeat it beside Book Online.
    document.querySelectorAll('.nav-actions .nav-phone').forEach(function (phone) {
        phone.remove();
    });
    document.querySelectorAll('.nav-menu a[href="/service-area"]').forEach(function (link) {
        if (link.textContent.trim() === 'Service Area') link.textContent = 'Service Areas';
    });
}

function requestServiceHref() {
    var local = document.getElementById('request') || document.getElementById('request-service');
    if (local) return '#' + local.id;
    var form = document.querySelector('form.request-form, form.contact-form, form[name="heating-check"]');
    if (form) {
        if (!form.id) form.id = 'request';
        var section = form.closest('section');
        if (section && !section.id) section.id = 'request';
        return '#' + (section && section.id ? section.id : form.id);
    }
    return '/#request-service';
}

function ensureRequestService() {
    var href = requestServiceHref();
    document.querySelectorAll('.page-contact, .cta-buttons, .hc-actions, .lp-actions').forEach(function (group) {
        if (group.querySelector('.page-contact-request')) return;
        var hasBook = group.querySelector('a[href*="housecallpro.com"]');
        var hasCall = group.querySelector('a[href^="tel:"]');
        if (!hasBook || !hasCall) return;
        var link = document.createElement('a');
        link.className = 'page-contact-request';
        link.href = href;
        link.textContent = 'Request Service';
        group.appendChild(link);
    });
    document.querySelectorAll('.book-bar').forEach(function (bar) {
        if (bar.querySelector('.book-bar-request')) return;
        var link = document.createElement('a');
        link.className = 'book-bar-request';
        link.href = href;
        link.textContent = 'Request Service';
        bar.appendChild(link);
    });
    document.querySelectorAll('.nav-actions').forEach(function (actions) {
        if (actions.querySelector('.nav-request')) return;
        var link = document.createElement('a');
        link.className = 'nav-request';
        link.href = href;
        link.textContent = 'Request Service';
        var menu = actions.querySelector('.menu-toggle');
        if (menu) actions.insertBefore(link, menu);
        else actions.appendChild(link);
    });
}

function initSiteChrome() {
    ensureBookBar();
    ensureHeaderPhone();
    ensureRequestService();
    initBookBarClearance();
    initHeroBookBar();
    initSectionFolds();
    initWrapChrome();
}

// The sticky bar and Request Service links can follow the first paint.
// Lead-form conversion listeners above stay on the deferred script.
function runSoon(fn) {
    function go() {
        var idle = window.requestIdleCallback || function (cb) { setTimeout(cb, 1); };
        idle(function () { fn(); }, { timeout: 1200 });
    }
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go, { once: true });
}

// Exit popup and scroll effects wait for a tap or several seconds so
// they are not on the critical path.
function runAfterIdle(fn) {
    var started = false;
    function start() {
        if (started) return;
        started = true;
        fn();
    }
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (name) {
        window.addEventListener(name, start, { once: true, passive: true });
    });
    function later() { setTimeout(start, 8000); }
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
}

runSoon(initSiteChrome);

// Dark Mode Toggle
function initThemeToggle() {
    const themeToggle = document.getElementById('themeToggle');
    const html = document.documentElement;

    if (!themeToggle) {
        console.error('Theme toggle button not found');
        return;
    }

    // Check for saved theme preference or default to light mode
    const savedTheme = localStorage.getItem('theme') || 'light';
    html.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    // Remove any existing event listeners by cloning the button
    const newToggle = themeToggle.cloneNode(true);
    themeToggle.parentNode.replaceChild(newToggle, themeToggle);

    // Add click event listener
    newToggle.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        
        const currentTheme = html.getAttribute('data-theme') || 'light';
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        html.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateThemeIcon(newTheme);
    });

    function updateThemeIcon(theme) {
        const currentToggle = document.getElementById('themeToggle');
        if (!currentToggle) return;
        
        const themeIcon = currentToggle.querySelector('.theme-icon');
        if (themeIcon) {
            themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
        } else {
            // Fallback: update button text directly if .theme-icon doesn't exist
            currentToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
        }
        // Update tooltip text
        currentToggle.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    }
}

runAfterIdle(initThemeToggle);

// Let browser handle scroll restoration naturally (prevents mobile jumping)

// Header scroll effect
function initHeaderScroll() {
    const header = document.querySelector('.header');
    if (!header) return;

    function updateHeader() {
        if (window.scrollY > 10) {
            header.classList.add('is-scrolled');
        } else {
            header.classList.remove('is-scrolled');
        }
    }

    // Run immediately
    updateHeader();
    
    // Run on scroll
    window.addEventListener('scroll', updateHeader, { passive: true });
    
    // Run again after a short delay to catch any race conditions
    setTimeout(updateHeader, 50);
}

function initTicketColor() {
    var tickets = document.querySelectorAll('.park-ticket');
    if (!tickets.length || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            var lit = entry.isIntersecting && entry.intersectionRatio >= 0.55;
            entry.target.classList.toggle('is-lit', lit);
        });
    }, { root: null, rootMargin: '-28% 0px -28% 0px', threshold: [0.55, 0.75] });
    Array.prototype.forEach.call(tickets, function (ticket) { observer.observe(ticket); });
}

function initServiceTileLight() {
    if (document.documentElement.dataset.svcLight) return;
    var tiles = Array.prototype.slice.call(document.querySelectorAll('.svc-tile, .svc-mini'));
    if (!tiles.length) return;
    document.documentElement.dataset.svcLight = '1';
    tiles.forEach(function (tile) { tile.classList.remove('is-lit'); });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(min-width: 900px)').matches) return;

    var userMoved = false;
    function clearLit() {
        tiles.forEach(function (tile) { tile.classList.remove('is-lit'); });
    }
    function updateLit() {
        if (!userMoved || window.scrollY < 80) {
            clearLit();
            return;
        }
        var mid = window.innerHeight * 0.5;
        var bandTop = window.innerHeight * 0.32;
        var bandBottom = window.innerHeight * 0.68;
        var best = null;
        var bestDist = Infinity;
        tiles.forEach(function (tile) {
            var rect = tile.getBoundingClientRect();
            var center = rect.top + rect.height / 2;
            if (center < bandTop || center > bandBottom) return;
            var dist = Math.abs(center - mid);
            if (dist < bestDist) {
                bestDist = dist;
                best = tile;
            }
        });
        tiles.forEach(function (tile) { tile.classList.toggle('is-lit', tile === best); });
    }
    window.addEventListener('scroll', function () {
        userMoved = true;
        updateLit();
    }, { passive: true });
    window.addEventListener('touchstart', function () {
        userMoved = true;
        updateLit();
    }, { passive: true });
}

// Initialize immediately and on DOMContentLoaded
initHeaderScroll();
initServiceTileLight();
document.addEventListener('DOMContentLoaded', initHeaderScroll);
document.addEventListener('DOMContentLoaded', initServiceTileLight);
document.addEventListener('DOMContentLoaded', initTicketColor);
requestAnimationFrame(() => initHeaderScroll());

// Mobile menu toggle - Declare these first
const menuToggle = document.querySelector('.menu-toggle');
const navMenu = document.querySelector('.nav-menu');

// Smooth scrolling for navigation links (exclude nomination button)
document.querySelectorAll('a[href^="#"]:not(#nominate-btn)').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
            // Close mobile menu if open
            navMenu?.classList.remove('active');
            menuToggle?.classList.remove('active');
            document.body.classList.remove('menu-open');
        }
    });
});

if (menuToggle) {
    menuToggle.addEventListener('click', () => {
        navMenu.classList.toggle('active');
        menuToggle.classList.toggle('active');
        // Lock/unlock body scroll
        document.body.classList.toggle('menu-open');
    });
}

// Close mobile menu when clicking outside (but not on nav links)
document.addEventListener('click', (e) => {
    // Don't interfere with nav link clicks
    if (e.target.closest('.nav-menu a')) {
        return; // Let the link work naturally
    }
    if (!e.target.closest('.nav') && navMenu?.classList.contains('active')) {
        navMenu.classList.remove('active');
        menuToggle?.classList.remove('active');
        document.body.classList.remove('menu-open');
    }
});

// Mobile dropdown toggle for Services
const hasDropdown = document.querySelector('.has-dropdown');
if (hasDropdown) {
    const dropdownLink = hasDropdown.querySelector(':scope > a');
    if (dropdownLink) {
        dropdownLink.addEventListener('click', (e) => {
            // Only toggle on mobile (when menu is in mobile mode)
            if (window.innerWidth <= 768) {
                e.preventDefault();
                hasDropdown.classList.toggle('mobile-open');
            }
        });
    }
}

// Stats Counter Animation
function animateCounter(element) {
    const target = parseInt(element.getAttribute('data-target'));
    const duration = 2000;
    const increment = target / (duration / 16);
    let current = 0;

    const updateCounter = () => {
        current += increment;
        if (current < target) {
            element.textContent = Math.floor(current).toLocaleString();
            requestAnimationFrame(updateCounter);
        } else {
            element.textContent = target.toLocaleString();
        }
    };

    updateCounter();
}

const statsObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const statNumber = entry.target.querySelector('.stat-number');
            if (statNumber && !statNumber.classList.contains('animated')) {
                statNumber.classList.add('animated');
                animateCounter(statNumber);
            }
        }
    });
}, { threshold: 0.5 });

document.querySelectorAll('.stat-card').forEach(card => {
    statsObserver.observe(card);
});

// Testimonials Slider
let currentTestimonial = 0;
const testimonialCards = document.querySelectorAll('.testimonial-card');
const testimonialDots = document.querySelectorAll('.dot');
const prevBtn = document.querySelector('.testimonial-btn.prev');
const nextBtn = document.querySelector('.testimonial-btn.next');

function showTestimonial(index) {
    testimonialCards.forEach((card, i) => {
        card.classList.toggle('active', i === index);
    });
    testimonialDots.forEach((dot, i) => {
        dot.classList.toggle('active', i === index);
    });
    currentTestimonial = index;
}

function nextTestimonial() {
    const next = (currentTestimonial + 1) % testimonialCards.length;
    showTestimonial(next);
}

function prevTestimonial() {
    const prev = (currentTestimonial - 1 + testimonialCards.length) % testimonialCards.length;
    showTestimonial(prev);
}

nextBtn?.addEventListener('click', nextTestimonial);
prevBtn?.addEventListener('click', prevTestimonial);

testimonialDots.forEach((dot, index) => {
    dot.addEventListener('click', () => showTestimonial(index));
});

// Auto-rotate testimonials
let testimonialInterval = setInterval(nextTestimonial, 5000);

// Pause on hover
const testimonialsSlider = document.querySelector('.testimonials-slider');
testimonialsSlider?.addEventListener('mouseenter', () => clearInterval(testimonialInterval));
testimonialsSlider?.addEventListener('mouseleave', () => {
    testimonialInterval = setInterval(nextTestimonial, 5000);
});

// Coupon Code Copy Functionality
function initCouponCopy() {
    const copyButtons = document.querySelectorAll('.copy-code-btn');
    
    if (copyButtons.length === 0) {
        console.warn('No copy buttons found');
        return;
    }
    
    copyButtons.forEach(button => {
        // Remove any existing listeners by cloning
        const newButton = button.cloneNode(true);
        button.parentNode.replaceChild(newButton, button);
        
        newButton.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            
            const code = this.getAttribute('data-copy');
            if (!code) {
                console.error('No data-copy attribute found');
                return;
            }
            
            const feedback = document.getElementById(`feedback-${code}`);
            const copyText = this.querySelector('.copy-text');
            
            // Copy to clipboard
            const copyToClipboard = (text) => {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    return navigator.clipboard.writeText(text);
                } else {
                    // Fallback for older browsers
                    return new Promise((resolve, reject) => {
                        const textArea = document.createElement('textarea');
                        textArea.value = text;
                        textArea.style.position = 'fixed';
                        textArea.style.left = '-999999px';
                        textArea.style.top = '-999999px';
                        document.body.appendChild(textArea);
                        textArea.focus();
                        textArea.select();
                        
                        try {
                            const successful = document.execCommand('copy');
                            document.body.removeChild(textArea);
                            if (successful) {
                                resolve();
                            } else {
                                reject(new Error('Copy command failed'));
                            }
                        } catch (err) {
                            document.body.removeChild(textArea);
                            reject(err);
                        }
                    });
                }
            };
            
            copyToClipboard(code).then(() => {
                // Show feedback
                if (feedback) {
                    feedback.classList.add('show');
                }
                
                // Update button text
                if (copyText) {
                    copyText.textContent = 'Copied!';
                }
                
                // Reset after 2 seconds
                setTimeout(() => {
                    if (feedback) {
                        feedback.classList.remove('show');
                    }
                    if (copyText) {
                        copyText.textContent = 'Copy';
                    }
                }, 2000);
            }).catch(err => {
                console.error('Failed to copy:', err);
                // Show error feedback
                if (copyText) {
                    copyText.textContent = 'Error';
                    setTimeout(() => {
                        copyText.textContent = 'Copy';
                    }, 2000);
                }
            });
        });
    });
}

// Initialize coupon copy on DOM ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCouponCopy);
} else {
    // DOM already loaded
    initCouponCopy();
}

// FAQ Accordion
function initFAQ() {
    const faqQuestions = document.querySelectorAll('.faq-question');
    if (faqQuestions.length === 0) {
        console.warn('No FAQ questions found');
        return;
    }
    
    faqQuestions.forEach(question => {
        // Remove any existing listeners by cloning
        const newQuestion = question.cloneNode(true);
        question.parentNode.replaceChild(newQuestion, question);
        
        newQuestion.addEventListener('click', (e) => {
            e.preventDefault();
            const faqItem = newQuestion.parentElement;
            const isActive = faqItem.classList.contains('active');

            // Close all FAQ items
            document.querySelectorAll('.faq-item').forEach(item => {
                item.classList.remove('active');
            });

            // Open clicked item if it wasn't active
            if (!isActive) {
                faqItem.classList.add('active');
            }
        });
    });
}

runAfterIdle(initFAQ);

// Homepage and contact lead forms post to Netlify with fetch so a Google Ads
// conversion is recorded only after Netlify accepts the submission. The page
// stays in place, which gives gtag time to send. Other Netlify forms keep
// their existing submit behavior.
const LEAD_FORM_NAMES = new Set([
    'contact',
    'homepage-contact',
    'heating-check',
    'heating-repair-request',
    'ac-repair-request',
    'maintenance-request',
    'ductwork-request',
    'exit-heating-check'
]);
const ADS_CONTACT_CONVERSION = 'AW-17839379589/-ZS0COa1_f8bEIWpvbpC';

function reportAdsContactConversion() {
    gtag('event', 'conversion', {
        send_to: ADS_CONTACT_CONVERSION
    });
}

function reportConfirmedLead(formName) {
    if (typeof gtag !== 'function') return;
    try {
        reportAdsContactConversion();
    } catch (err) {
        // Keep going so a conversion error still allows the GA4 event.
    }
    try {
        const leadLabels = {
            'homepage-contact': 'Homepage Contact Form Submission',
            'heating-check': 'Heating Safety Check',
            'heating-repair-request': 'Heating Repair Request',
            'ac-repair-request': 'AC Repair Request',
            'maintenance-request': 'Maintenance Request',
            'ductwork-request': 'Ductwork Request',
            'exit-heating-check': 'Exit Heating Safety Check'
        };
        const leadEvent = {
            event_category: 'Contact',
            event_label: leadLabels[formName] || 'Contact Form Submission'
        };
        if (formName === 'heating-check') {
            leadEvent.offer = 'heating_safety_check';
        } else if (formName === 'heating-repair-request') {
            leadEvent.offer = 'heating_repair';
        } else if (formName === 'ac-repair-request') {
            leadEvent.offer = 'ac_repair';
        }
        trackGa4Event('generate_lead', leadEvent);
    } catch (err) {
        // Confirmation is shown by the caller even if analytics throws.
    }
}

function bookingAnchorHtml(label) {
    const link = document.querySelector('a[data-track="book-online"]');
    if (!link) return 'Book Online';
    const href = link.href.replace(/"/g, '%22');
    return '<a href="' + href + '" data-track="book-online" data-book-label="' + label + '" target="_blank" rel="noopener noreferrer">Book Online</a>';
}

function showHeatingCheckSuccess(form) {
    const card = form.closest('.hc-form-card');
    const success = document.createElement('div');
    success.className = 'hc-success';
    success.setAttribute('role', 'status');
    success.setAttribute('aria-live', 'polite');
    success.setAttribute('aria-atomic', 'true');
    success.innerHTML = '<h2 id="hc-success-title" tabindex="-1">Your Heating Safety Check Request Was Received!</h2>'
        + '<p>Thank you for contacting Crazy Comfort! We\'ve received your request for a Heating Safety Check. We will call you to confirm the time.</p>'
        + '<p class="hc-success-note">Submitting this form requests an appointment. It does not confirm the time. Or ' + bookingAnchorHtml('Heating Safety Check success') + ' if you prefer to pick a time yourself.</p>'
        + '<p class="hc-legal"><a href="/privacy-policy">Privacy Policy</a> | <a href="/terms-conditions">Terms &amp; Conditions</a></p>';

    if (card) {
        card.setAttribute('aria-labelledby', 'hc-success-title');
        card.replaceChildren(success);
    } else {
        form.replaceWith(success);
    }

    const heading = success.querySelector('#hc-success-title');
    const scrollTarget = card || success;
    window.requestAnimationFrame(function() {
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        scrollTarget.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            block: 'start'
        });
        if (heading) heading.focus({ preventScroll: true });
    });
}

function showRepairRequestSuccess(form) {
    const card = form.closest('.request-card');
    const success = document.createElement('div');
    success.className = 'repair-success';
    success.setAttribute('role', 'status');
    success.setAttribute('tabindex', '-1');
    success.innerHTML = '<h2>Request received</h2>'
        + '<p>We will call you to confirm a time. This form requests a call back. It does not confirm an appointment.</p>'
        + '<p>To pick a time now, use ' + bookingAnchorHtml('Repair request success') + '.</p>'
        + '<p class="request-legal"><a href="/privacy-policy">Privacy Policy</a> · <a href="/terms-conditions">Terms &amp; Conditions</a></p>';

    const head = card ? card.querySelector('.request-card-head') : null;
    if (head) head.hidden = true;
    form.replaceWith(success);

    window.requestAnimationFrame(function() {
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const scrollTarget = card || success;
        scrollTarget.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            block: 'start'
        });
        success.focus({ preventScroll: true });
    });
}

function showExitHeatingCheckSuccess(form) {
    const dialog = form.closest('.cc-exit-dialog');
    const lead = dialog ? dialog.querySelector('.cc-exit-lead') : null;
    if (lead) lead.hidden = true;
    const thanks = document.createElement('div');
    thanks.className = 'cc-exit-thanks';
    thanks.setAttribute('role', 'status');
    thanks.setAttribute('aria-live', 'polite');
    thanks.setAttribute('tabindex', '-1');
    const message = document.createElement('p');
    message.textContent = "Thanks. We'll call or text to set up a time.";
    thanks.appendChild(message);
    form.replaceWith(thanks);
    thanks.focus({ preventScroll: true });
}

function showLeadFormSuccess(form) {
    const formName = netlifyFormName(form);
    if (formName === 'exit-heating-check') {
        showExitHeatingCheckSuccess(form);
        return;
    }
    if (formName === 'heating-check') {
        showHeatingCheckSuccess(form);
        return;
    }
    if (formName === 'heating-repair-request' || formName === 'ac-repair-request') {
        showRepairRequestSuccess(form);
        return;
    }

    const field = form.querySelector('input:not([type="hidden"]), textarea, select');
    const color = field ? window.getComputedStyle(field).color : '';
    const success = document.createElement('div');
    success.setAttribute('role', 'status');
    success.setAttribute('tabindex', '-1');
    success.style.cssText = 'text-align: center; padding: 1.5rem 0.5rem; scroll-margin-top: calc(var(--total-header-height, 154px) + 1rem);';
    if (color) success.style.color = color;
    success.innerHTML = '<p style="font-size: 1.35rem; font-weight: 800; margin: 0 0 0.5rem;">Thank you!</p>'
        + '<p style="margin: 0; line-height: 1.6;">Your request was sent. We will get back to you shortly. For immediate help, call <a href="tel:832-403-7466" style="color: inherit; font-weight: 700;">832-403-7466</a>.</p>';
    form.replaceWith(success);
    window.requestAnimationFrame(function() {
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        success.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            block: 'start'
        });
        success.focus({ preventScroll: true });
    });
}

function showLeadFormError(form) {
    let error = form.querySelector('.lead-form-error');
    if (!error) {
        error = document.createElement('p');
        error.className = 'lead-form-error';
        error.setAttribute('role', 'alert');
        error.style.cssText = 'color: #ff5a6a; font-size: 0.9rem; margin: 0 0 0.75rem; text-align: center;';
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.before(error);
        } else {
            form.appendChild(error);
        }
    }
    error.textContent = 'We could not send your request. Please try again or call 832-403-7466.';
}

function bindLeadForm(form) {
    form.addEventListener('submit', function(e) {
        e.preventDefault();

        if (form.dataset.leadSubmitting === 'true') return;
        form.dataset.leadSubmitting = 'true';

        const submitBtn = form.querySelector('button[type="submit"]');
        const originalText = submitBtn ? submitBtn.textContent : '';
        const existingError = form.querySelector('.lead-form-error');
        if (existingError) existingError.remove();

        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Sending...';
        }

        const params = new URLSearchParams(window.location.search);
        ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function(key) {
            const field = form.querySelector('input[name="' + key + '"]');
            const value = params.get(key);
            if (field && value) field.value = value.slice(0, 200);
        });

        const formData = new FormData(form);

        fetch('/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams(formData).toString()
        })
        .then(function(response) {
            if (!response.ok) {
                throw new Error('Netlify rejected the submission');
            }
            if (form.dataset.leadTracked === 'true') return;
            form.dataset.leadTracked = 'true';
            try {
                reportConfirmedLead(netlifyFormName(form));
            } catch (err) {
                // A tracking failure should not hide a submission Netlify already accepted.
            }
            showLeadFormSuccess(form);
        })
        .catch(function() {
            delete form.dataset.leadSubmitting;
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
            showLeadFormError(form);
        });
    });
}

// Netlify removes data-netlify from published HTML and keeps the form-name field.
// Match either so this still binds after deploy.
function netlifyFormName(form) {
    if (form.hasAttribute('data-netlify')) return form.getAttribute('name');
    const formName = form.querySelector('input[name="form-name"]');
    return formName ? formName.value : '';
}

document.querySelectorAll('form').forEach(form => {
    const name = netlifyFormName(form);
    if (!name) return;

    if (LEAD_FORM_NAMES.has(name)) {
        bindLeadForm(form);
        return;
    }

    form.addEventListener('submit', function() {
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Sending...';
        }
    });
});

// CTA button handler
const ctaButton = document.querySelector('.cta-button');
if (ctaButton) {
    ctaButton.addEventListener('click', () => {
        document.querySelector('#contact').scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    });
}

function initProgressiveReveal() {
    document.querySelectorAll('.park-hero, .park-tickets, .park-hero *, .park-tickets *').forEach(function (el) {
        el.classList.remove('cc-reveal-target', 'is-in');
    });
    if (!document.body || document.documentElement.dataset.revealReady) return;
    document.documentElement.dataset.revealReady = '1';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;
    var skip = '.park-hero, .park-tickets, .header, .top-contact-bar, .park-hero-mascot';
    var nodes = document.querySelectorAll('.service-card, .about-content, .gallery-item, .faq-item, .homepage-headline, .stat-item, .trust-card');
    var pending = [];
    nodes.forEach(function (el) {
        if (el.closest(skip) || el.closest('.park-hero, .park-tickets')) return;
        var rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.9 && rect.bottom > 0) return;
        el.classList.add('cc-reveal-target');
        pending.push(el);
    });
    if (!pending.length) return;
    document.documentElement.classList.add('cc-reveal');
    var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
        });
    }, { threshold: 0.08, rootMargin: '0px 0px -8% 0px' });
    pending.forEach(function (el) { observer.observe(el); });
    setTimeout(function () {
        document.documentElement.classList.add('cc-revealed');
        pending.forEach(function (el) { el.classList.add('is-in'); });
    }, 1500);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProgressiveReveal);
} else {
    initProgressiveReveal();
}

runAfterIdle(function () {
    window.addEventListener('scroll', () => {
        const scrolled = window.pageYOffset;
        const hero = document.querySelector('.hero-background');
        if (hero) {
            hero.style.transform = `translateY(${scrolled * 0.5}px)`;
        }
    }, { passive: true });

    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-menu a[href^="#"]');
    window.addEventListener('scroll', () => {
        let current = '';
        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            if (pageYOffset >= sectionTop - 200) {
                current = section.getAttribute('id');
            }
        });
        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${current}`) {
                link.classList.add('active');
            }
        });
    }, { passive: true });
});

// Service Read More Toggle
function initServiceReadMore() {
    const readMoreLinks = document.querySelectorAll('.service-read-more');
    
    readMoreLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const serviceCard = this.closest('.service-card');
            const paragraph = serviceCard.querySelector('p');
            const isExpanded = paragraph.classList.contains('expanded');
            
            if (isExpanded) {
                paragraph.classList.remove('expanded');
                this.textContent = 'Read More';
                this.classList.remove('expanded');
            } else {
                paragraph.classList.add('expanded');
                this.textContent = 'Read Less';
                this.classList.add('expanded');
            }
        });
    });
}

runAfterIdle(initServiceReadMore);

// Nomination Modal
function initNominationModal() {
    const modal = document.getElementById('nomination-modal');
    const nominateBtn = document.getElementById('nominate-btn');
    const closeBtn = document.querySelector('.nomination-modal-close');
    const cancelBtn = document.querySelector('.nomination-modal-cancel');
    const overlay = document.querySelector('.nomination-modal-overlay');
    const form = document.querySelector('.nomination-form');
    const formMessage = document.getElementById('nomination-form-message');
    const submitButton = form?.querySelector('.nomination-submit');

    if (!modal || !nominateBtn) {
        console.warn('Nomination modal elements not found');
        return;
    }

    // Open modal
    function openModal() {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
        // Focus on first input
        const firstInput = form?.querySelector('input, textarea');
        if (firstInput) {
            setTimeout(() => firstInput.focus(), 100);
        }
    }

    // Close modal
    function closeModal() {
        modal.classList.remove('active');
        document.body.style.overflow = '';
        // Reset form message
        if (formMessage) {
            formMessage.textContent = '';
            formMessage.className = 'nomination-form-message';
            formMessage.style.display = 'none';
        }
    }

    // Event listeners
    nominateBtn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        openModal();
        return false;
    });

    if (closeBtn) {
        closeBtn.addEventListener('click', closeModal);
    }

    if (cancelBtn) {
        cancelBtn.addEventListener('click', closeModal);
    }

    if (overlay) {
        overlay.addEventListener('click', closeModal);
    }

    // Close on ESC key
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && modal.classList.contains('active')) {
            closeModal();
        }
    });

    // Form submission
    if (form && submitButton) {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const originalText = submitButton.textContent;
            submitButton.textContent = 'Submitting...';
            submitButton.disabled = true;

            if (formMessage) {
                formMessage.textContent = '';
                formMessage.className = 'nomination-form-message';
                formMessage.style.display = 'none';
            }

            try {
                const formData = new FormData(form);
                const response = await fetch(form.getAttribute('action'), {
                    method: 'POST',
                    body: formData,
                    headers: {
                        'Accept': 'application/json'
                    }
                });

                if (response.ok) {
                    if (formMessage) {
                        formMessage.textContent = 'Thank you! Your nomination has been submitted successfully. We will review it and get back to you soon.';
                        formMessage.className = 'nomination-form-message success';
                        formMessage.style.display = 'block';
                    }
                    form.reset();
                    // Close modal after 3 seconds
                    setTimeout(() => {
                        closeModal();
                    }, 3000);
                } else {
                    const data = await response.json();
                    throw new Error(data.error || 'Submission failed');
                }
            } catch (error) {
                console.error('Form submission error:', error);
                if (formMessage) {
                    formMessage.textContent = error.message || 'There was an error submitting your nomination. Please try again or call us at (832) 403-7466.';
                    formMessage.className = 'nomination-form-message error';
                    formMessage.style.display = 'block';
                }
            } finally {
                submitButton.textContent = originalText;
                submitButton.disabled = false;
            }
        });
    }
}

// Initialize nomination modal on DOM ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNominationModal);
} else {
    initNominationModal();
}

// Trust Cards Scroll Animation - Checkmark Pop-up
function initTrustCardAnimations() {
    const trustCards = document.querySelectorAll('.trust-card');
    
    if (trustCards.length === 0) {
        return;
    }
    
    const trustObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry, index) => {
            if (entry.isIntersecting) {
                // Add a slight delay for each card to create a cascading effect
                setTimeout(() => {
                    entry.target.classList.add('visible');
                }, index * 150); // 150ms delay between each card
                
                // Stop observing once animated
                trustObserver.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.3,
        rootMargin: '0px 0px -50px 0px'
    });
    
    trustCards.forEach(card => {
        trustObserver.observe(card);
    });
}

// Initialize trust card animations on DOM ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTrustCardAnimations);
} else {
    initTrustCardAnimations();
}

// Attic Modal
function initAtticModal() {
    const openBtn = document.querySelector('[data-open-attic-modal]');
    const modal = document.getElementById('attic-modal');
    const closeBtn = modal?.querySelector('.attic-modal-close');
    const overlay = modal?.querySelector('.attic-modal-overlay');

    if (!openBtn || !modal) return;

    function openModal() {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeModal() {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }

    openBtn.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (overlay) overlay.addEventListener('click', closeModal);

    // Close on ESC key
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && modal.classList.contains('active')) {
            closeModal();
        }
    });
}

// Scroll-based animations for headlines
function initScrollAnimations() {
    document.querySelectorAll('.homepage-headline').forEach(function (headline) {
        headline.classList.add('visible');
    });
}

function markWrapWords() {
    if (!document.body || (!document.body.classList.contains('lp-light') && !document.body.classList.contains('site-brand') && !document.body.classList.contains('hc-page'))) return;
    const nodes = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    const pattern = /\b(Crazy|Comfort)\b/;
    while ((node = walker.nextNode())) {
        if (!pattern.test(node.nodeValue)) continue;
        const parent = node.parentElement;
        if (!parent || parent.closest('script, style, .cc-hot, input, textarea, button')) continue;
        if (!parent.closest('h1, h2')) continue;
        nodes.push(node);
    }
    const used = new Set();
    nodes.forEach(function (textNode) {
        const heading = textNode.parentElement.closest('h1, h2');
        if (!heading || used.has(heading)) return;
        const text = textNode.nodeValue;
        const match = text.match(/\b(Crazy|Comfort)\b/);
        if (!match) return;
        used.add(heading);
        const index = match.index;
        const frag = document.createDocumentFragment();
        frag.appendChild(document.createTextNode(text.slice(0, index)));
        const span = document.createElement('span');
        span.className = 'cc-hot';
        span.textContent = match[1];
        frag.appendChild(span);
        frag.appendChild(document.createTextNode(text.slice(index + match[0].length)));
        textNode.parentNode.replaceChild(frag, textNode);
    });
}

runAfterIdle(function () {
    markWrapWords();
    initAtticModal();
    initScrollAnimations();
});

// Gentle exit card for the $59 Heating Safety Check.
// Shown at most once every 14 days. A form submit, call, or booking link
// suppresses it until those localStorage keys are cleared.
const EXIT_SEEN_KEY = 'ccExitHeatingCheck';
const EXIT_OPTOUT_KEY = 'ccExitHeatingCheckOptOut';
const EXIT_SEEN_MS = 14 * 24 * 60 * 60 * 1000;

function exitStorageGet(key) {
    try {
        return window.localStorage.getItem(key);
    } catch (err) {
        return null;
    }
}

function exitStorageSet(key, value) {
    try {
        window.localStorage.setItem(key, value);
        return true;
    } catch (err) {
        return false;
    }
}

let exitPopupMemoryBlock = false;

function exitPopupOptedOut() {
    return exitStorageGet(EXIT_OPTOUT_KEY) === '1';
}

function exitPopupSeenRecently() {
    const raw = exitStorageGet(EXIT_SEEN_KEY);
    if (!raw) return false;
    const seenAt = Number(raw);
    if (!seenAt) return true;
    return (Date.now() - seenAt) < EXIT_SEEN_MS;
}

function exitPopupSuppressed() {
    return exitPopupMemoryBlock || exitPopupOptedOut() || exitPopupSeenRecently();
}

function exitPopupRememberOptOut() {
    exitPopupMemoryBlock = true;
    exitStorageSet(EXIT_OPTOUT_KEY, '1');
}

function exitPopupBlockedPath() {
    const path = (window.location.pathname || '/').toLowerCase();
    const bare = path.replace(/\/+$/, '') || '/';
    if (bare === '/heating-check' || bare === '/specials' || bare === '/contact') return true;
    if (path.indexOf('booking') !== -1) return true;
    if (path.indexOf('thank') !== -1) return true;
    return false;
}

function exitPopupUsesPointerExit() {
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

function exitDialogMarkup() {
    return ''
        + '<div class="cc-exit-card">'
        + '<button type="button" class="cc-exit-close" aria-label="Close">'
        + '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">'
        + '<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"></path>'
        + '</svg></button>'
        + '<p class="cc-exit-kicker">Before you go</p>'
        + '<h2 id="cc-exit-title" class="cc-exit-title">$59 Heating Safety Check</h2>'
        + '<p id="cc-exit-lead" class="cc-exit-lead">Get your heat checked before the next cold snap.</p>'
        + '<form class="cc-exit-form" name="exit-heating-check" method="POST" data-netlify="true" netlify-honeypot="bot-field">'
        + '<input type="hidden" name="form-name" value="exit-heating-check">'
        + '<input type="hidden" name="subject" value="Exit popup: $59 Heating Safety Check">'
        + '<input type="hidden" name="service_requested" value="$59 Heating Safety Check">'
        + '<input type="hidden" name="page" value="">'
        + '<input type="hidden" name="utm_source" value="">'
        + '<input type="hidden" name="utm_medium" value="">'
        + '<input type="hidden" name="utm_campaign" value="">'
        + '<input type="hidden" name="utm_content" value="">'
        + '<input type="hidden" name="utm_term" value="">'
        + '<p class="netlify-honeypot" hidden><label>Don\'t fill this out: <input name="bot-field" tabindex="-1" autocomplete="off"></label></p>'
        + '<label class="cc-exit-field"><span class="cc-exit-label">Name</span>'
        + '<input id="cc-exit-name" name="name" type="text" autocomplete="name" required aria-required="true"></label>'
        + '<label class="cc-exit-field"><span class="cc-exit-label">Phone</span>'
        + '<input id="cc-exit-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required aria-required="true"></label>'
        + '<label class="cc-exit-field"><span class="cc-exit-label">ZIP <span class="cc-exit-optional">optional</span></span>'
        + '<input id="cc-exit-zip" name="zip" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="10"></label>'
        + '<button type="submit" class="cc-exit-submit">Request this check</button>'
        + '</form>'
        + '<p class="cc-exit-alt"><a class="cc-exit-link" href="' + HCP_BOOKING_URL + '" data-track="book-online" data-book-label="Exit heating check" target="_blank" rel="noopener noreferrer">Book online</a>'
        + ' or call <a class="cc-exit-link" href="tel:832-403-7466">832-403-7466</a>.</p>'
        + '<button type="button" class="cc-exit-dismiss">No thanks</button>'
        + '<p class="cc-exit-legal"><a href="/privacy-policy">Privacy Policy</a> · <a href="/terms-conditions">Terms &amp; Conditions</a></p>'
        + '</div>';
}

function initExitHeatingCheck() {
    document.addEventListener('submit', function () {
        exitPopupRememberOptOut();
    }, true);

    document.addEventListener('click', function (event) {
        const target = event.target;
        if (!target || typeof target.closest !== 'function') return;
        const link = target.closest('a[href^="tel:"], a[data-track="book-online"], a[href*="book.housecallpro.com"]');
        if (!link) return;
        exitPopupRememberOptOut();
    }, true);

    if (exitPopupBlockedPath() || !document.body) return;
    if (exitPopupSuppressed()) return;

    let dialog = document.getElementById('cc-exit-dialog');
    let created = false;
    if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.id = 'cc-exit-dialog';
        dialog.className = 'cc-exit-dialog';
        dialog.innerHTML = exitDialogMarkup();
        dialog.inert = true;
        document.body.appendChild(dialog);
        created = true;
    }

    if (typeof dialog.showModal !== 'function') return;

    dialog.setAttribute('aria-labelledby', 'cc-exit-title');
    dialog.setAttribute('aria-describedby', 'cc-exit-lead');
    if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1');

    const form = dialog.querySelector('form');
    if (!form) return;
    const pageField = form.querySelector('input[name="page"]');
    if (pageField) pageField.value = window.location.pathname.slice(0, 300);
    if (created) bindLeadForm(form);

    let returnFocus = null;

    function finishClose() {
        document.documentElement.classList.remove('cc-exit-open');
        dialog.inert = true;
        const back = returnFocus;
        returnFocus = null;
        if (back && typeof back.focus === 'function' && document.contains(back)) {
            back.focus({ preventScroll: true });
        }
    }

    dialog.addEventListener('close', finishClose);

    function closeExitPopup() {
        if (!dialog.open) return;
        dialog.close();
    }

    const closeBtn = dialog.querySelector('.cc-exit-close');
    const dismissBtn = dialog.querySelector('.cc-exit-dismiss');
    if (closeBtn) closeBtn.addEventListener('click', closeExitPopup);
    if (dismissBtn) dismissBtn.addEventListener('click', closeExitPopup);

    dialog.addEventListener('click', function (event) {
        if (event.target === dialog) closeExitPopup();
    });

    function exitFocusable() {
        return Array.prototype.filter.call(
            dialog.querySelectorAll('button, a[href], input, textarea, select'),
            function (el) {
                if (el.disabled || el.tabIndex < 0) return false;
                if (el.closest('[hidden]')) return false;
                return true;
            }
        );
    }

    dialog.addEventListener('keydown', function (event) {
        if (event.key !== 'Tab' || !dialog.open) return;
        const focusable = exitFocusable();
        if (!focusable.length) {
            event.preventDefault();
            return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (event.shiftKey) {
            if (active === first || active === dialog || !dialog.contains(active)) {
                event.preventDefault();
                last.focus();
            }
            return;
        }
        if (active === last || !dialog.contains(active)) {
            event.preventDefault();
            first.focus();
        }
    });

    function openExitPopup() {
        if (dialog.open || exitPopupSuppressed()) return;
        const active = document.activeElement;
        if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) && !dialog.contains(active)) return;
        returnFocus = active && active !== document.body ? active : null;
        dialog.inert = false;
        try {
            dialog.showModal();
        } catch (err) {
            dialog.inert = true;
            return;
        }
        exitPopupMemoryBlock = true;
        exitStorageSet(EXIT_SEEN_KEY, String(Date.now()));
        document.documentElement.classList.add('cc-exit-open');
        dialog.focus({ preventScroll: true });
    }

    if (exitPopupUsesPointerExit()) {
        // Dwell is checked when the pointer actually leaves. Nothing opens on a timer.
        document.addEventListener('mouseout', function (event) {
            if (dialog.open || exitPopupSuppressed()) return;
            if (performance.now() < 10000) return;
            if (event.relatedTarget || event.toElement) return;
            if (event.clientY > 0) return;
            openExitPopup();
        });
        return;
    }

    // Phones: after a finger has reached the halfway point, a fast fling that
    // arrives in the top quarter opens the card. No show-timer. Anchor jumps
    // and slow scrolls never arm it, because they are not touch flings.
    let reachedHalf = false;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let gestureStartY = lastY;
    let gestureStartT = lastT;
    let flickingUp = false;
    let lastTouchAt = 0;

    document.addEventListener('touchmove', function () {
        lastTouchAt = performance.now();
    }, { passive: true });

    window.addEventListener('scroll', function () {
        const now = performance.now();
        const y = window.scrollY;
        const scrollingEl = document.scrollingElement || document.documentElement;
        const scrollable = scrollingEl.scrollHeight - window.innerHeight;
        const touchRecent = lastTouchAt && (now - lastTouchAt) <= 1800;

        if (!touchRecent || dialog.open || exitPopupSuppressed() || scrollable < 480) {
            flickingUp = false;
            lastY = y;
            lastT = now;
            gestureStartY = y;
            gestureStartT = now;
            return;
        }

        const progress = y / scrollable;
        if (y > lastY + 1 && progress >= 0.5) reachedHalf = true;

        const goingUp = y < lastY - 1;
        const gap = now - lastT;
        if (goingUp && (!flickingUp || gap > 280 || (now - gestureStartT) > 1800)) {
            gestureStartY = lastY;
            gestureStartT = now;
            flickingUp = true;
        } else if (!goingUp) {
            flickingUp = false;
            gestureStartY = y;
            gestureStartT = now;
        }

        const traveled = gestureStartY - y;
        const elapsed = Math.max(16, now - gestureStartT);
        const minTravel = Math.max(window.innerHeight * 0.45, scrollable * 0.18);
        const velocity = traveled / elapsed;
        const nearTop = progress <= 0.25;
        if (reachedHalf && flickingUp && nearTop && traveled >= minTravel && velocity >= 1.1 && elapsed <= 1800) {
            openExitPopup();
        }

        lastY = y;
        lastT = now;
    }, { passive: true });
}

if (document.body) initExitHeatingCheck();
else document.addEventListener('DOMContentLoaded', initExitHeatingCheck);
