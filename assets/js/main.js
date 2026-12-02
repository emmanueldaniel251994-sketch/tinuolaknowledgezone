(() => {
  const toggle = document.querySelector('.menu-toggle');
  const links = document.querySelector('.nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    links.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
      links.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    }));
  }

  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  const enquiryForm = document.querySelector('.contact-form');
  if (enquiryForm) {
    enquiryForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!enquiryForm.reportValidity()) return;
      const formData = new FormData(enquiryForm);
      const body = [
        'A new enquiry has been submitted through the Tinuola Knowledge Zone website.',
        '',
        `Name: ${formData.get('name')}`,
        `Email: ${formData.get('email')}`,
        `I am a: ${formData.get('visitor-type')}`,
        '',
        'Message:',
        formData.get('message')
      ].join('\n');
      const whatsappUrl = `https://wa.me/2348133714048?text=${encodeURIComponent(body)}`;
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    });
  }
})();