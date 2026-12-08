function applyTimeTheme() {
  const hour = new Date().getHours();
  document.body.dataset.theme = hour >= 7 && hour < 18 ? "day" : "night";
}

applyTimeTheme();
setInterval(applyTimeTheme, 300000);

const siteHeader = document.querySelector(".site-header");
const updateHeader = () => siteHeader.classList.toggle("is-scrolled", window.scrollY > 24);
updateHeader();
window.addEventListener("scroll", updateHeader, { passive: true });

if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const revealItems = document.querySelectorAll(".section-heading, .offer-card, .principle, .case, .workflow-step, .role, .career-band, .contact-panel");
  revealItems.forEach((item) => item.dataset.reveal = "");

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: .12, rootMargin: "0px 0px -42px" });

  revealItems.forEach((item) => revealObserver.observe(item));
  requestAnimationFrame(() => document.body.classList.add("reveal-ready"));
}

function trackAction(name) {
  if (window.plausible) {
    window.plausible(name);
  }
  if (window.gtag) {
    window.gtag("event", name, { event_category: "Portfolio" });
  }
}

document.querySelectorAll("[data-track]").forEach((element) => {
  element.addEventListener("click", () => trackAction(element.dataset.track));
});

async function copyPitch(event) {
  const button = event.currentTarget;
  const box = document.getElementById("pitchText");
  const text = box.dataset.copyText;
  const originalLabel = button.textContent;
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    const fallback = document.createElement("textarea");
    fallback.value = text;
    fallback.setAttribute("readonly", "");
    fallback.style.position = "fixed";
    fallback.style.left = "-9999px";
    document.body.appendChild(fallback);
    fallback.select();
    copied = document.execCommand("copy");
    fallback.remove();
  }

  if (copied) {
    trackAction("Copy Pitch");
    button.textContent = "Pitch Copied";
    window.setTimeout(() => {
      button.textContent = originalLabel;
    }, 1800);
  } else {
    const range = document.createRange();
    const selection = window.getSelection();
    range.selectNodeContents(box);
    selection.removeAllRanges();
    selection.addRange(range);
    button.textContent = "Pitch Selected";
    window.setTimeout(() => {
      button.textContent = originalLabel;
    }, 1800);
  }
}

async function submitInquiry(event) {
  event.preventDefault();
  trackAction("Submit Inquiry");
  const form = event.currentTarget;
  const output = document.getElementById("messageOutput");
  const button = form.querySelector("button[type='submit']");
  const originalLabel = button.textContent;
  const formData = new FormData(form);
  button.textContent = "Sending";
  button.disabled = true;
  output.textContent = "Sending your message.";

  try {
    const response = await fetch("/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(formData).toString()
    });

    if (!response.ok) {
      throw new Error("Form submission failed");
    }

    form.reset();
    output.textContent = "Message sent. Jamaal will receive it through the portfolio inquiry workflow.";
  } catch {
    const name = document.getElementById("name").value.trim() || "A portfolio visitor";
    const email = document.getElementById("email").value.trim();
    const interest = document.getElementById("interest").value || "Portfolio inquiry";
    const message = document.getElementById("message").value.trim() || "I want to talk about a project, job, campaign, or automation system.";
    const subject = encodeURIComponent(`Portfolio inquiry from ${name}`);
    const body = encodeURIComponent(`Hi Jamaal,\n\n${message}\n\nInterest: ${interest}\nReply email: ${email}\n\nBest,\n${name}`);
    output.textContent = "The form could not submit here. Opening an email draft instead.";
    window.location.href = `mailto:leealday@gmail.com?subject=${subject}&body=${body}`;
  } finally {
    button.textContent = originalLabel;
    button.disabled = false;
  }
}
