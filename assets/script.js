document.addEventListener('alpine:init', () => {
  Alpine.data('app', () => ({
    appCurrency: {
      ratesUsd: Object.entries(window.currencyRatesUsd || {}).reduce((rates, [code, value]) => {
        rates[(code || '').toLowerCase()] = value;
        return rates;
      }, {}),
      currency: (window.defaultCurrency || 'usd').toLowerCase(),

      convert(price, fromCurrency, toCurrency = this.currency) {
        const normalizedFromCurrency = (fromCurrency || '').toLowerCase();
        const normalizedToCurrency = (toCurrency || this.currency || '').toLowerCase();
        const fromRate = this.ratesUsd[normalizedFromCurrency];
        const toRate = this.ratesUsd[normalizedToCurrency];

        if (normalizedFromCurrency === normalizedToCurrency) {
          return price;
        }
        
        if (!fromRate || !toRate) {
          console.error('Invalid currency conversion', { fromCurrency, toCurrency, rates: this.ratesUsd });
          return price;
        }

        return (price / fromRate) * toRate;
      },
      
      format(price, fromCurrency, locale = 'en-US') {
        const toCurrency = (this.currency || fromCurrency || 'usd').toLowerCase();
        const convertedPrice = this.convert(price, fromCurrency, toCurrency);

        return new Intl.NumberFormat(locale, {
          style: 'currency',
          currency: toCurrency.toUpperCase(),
          currencyDisplay: 'symbol',
        }).format(convertedPrice);
      },
      
      init() {
        const storedCurrency = localStorage.getItem('currency')?.toLowerCase();

        if (storedCurrency && this.ratesUsd[storedCurrency]) {
          this.currency = storedCurrency;
        } else if (storedCurrency) {
          console.error('Invalid currency in local storage', storedCurrency, this.ratesUsd);
        }

        const initCurrencySelectors = () => {
          document.querySelectorAll('.currency-selector select').forEach((element) => {
            if (element.dataset.currencyReady === '1') {
              return;
            }

            element.dataset.currencyReady = '1';

            Array.from(element.options).forEach((option) => {
              option.value = option.value.toLowerCase();
            });

            element.value = this.currency;

            const choices = new Choices(element, {
              searchEnabled: false,
              shouldSort: false,
              allowHTML: false,
              itemSelectText: ''
            });

            const syncCurrency = (value) => {
              const normalizedValue = (value || '').toLowerCase();
              if (!this.ratesUsd[normalizedValue]) {
                return;
              }

              this.currency = normalizedValue;
              localStorage.setItem('currency', normalizedValue);
            };

            element.addEventListener('change', (event) => {
              syncCurrency(event.target.value);
            });

            choices.setChoiceByValue(this.currency);
          });
        };

        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', initCurrencySelectors, { once: true });
        } else {
          initCurrencySelectors();
        }

        window.addEventListener('load', initCurrencySelectors, { once: true });
      },
    },

    appCart: {

      items: [],
      
      updateLocalStorage: function () {
        localStorage.setItem('cart', JSON.stringify(this.items));
      },
      
      set: function (items) {
        this.items = items;
        this.updateLocalStorage();
      },
      
      add: function (productId, variantId, quantity, parentVariantId = null) {
        const item = this.items.find((item) => item.variantId === variantId && (!item.parentVariantId || item.parentVariantId === parentVariantId));

        if (item) {
          item.quantity += quantity;
        } else {
          this.items.push({ productId, variantId, quantity, parentVariantId });
        }

        this.updateLocalStorage();
      },
      
      remove: function (variantId, parentVariantId = null) {
        this.items = this.items.filter((item) => item.variantId !== variantId || (item.parentVariantId && item.parentVariantId !== parentVariantId));
        this.updateLocalStorage();
      },
      
      editQuantity: function (variantId, quantity) {
        const item = this.items.find((item) => item.variantId === variantId);
        item.quantity = quantity;
        this.updateLocalStorage();
      },

      isInCart: function (variantId, parentVariantId = null) {
        return this.items.some((item) => item.variantId === variantId && (!item.parentVariantId || item.parentVariantId === parentVariantId));
      },
      
      get countWithQuantities() {
        return this.items.reduce((acc, item) => {
          if (!item.parentVariantId) {
            return acc + item.quantity;
          }

          return acc;
        }, 0);
      },
      
      init: function () {
        if (localStorage.getItem('cart')) {
          try {
            this.items = JSON.parse(localStorage.getItem('cart'));
            if (!Array.isArray(this.items)) {
              this.items = [];
            }
          } catch (error) {
            console.error('Error parsing cart from local storage', error);
            this.items = [];
          }
        }
      }
    },

    appCustomer: {
      modalIsOpen: false,
      modalStep: 1,
      modalEmail: '',
      modalOtpDigits: Array(6).fill(''),
      modalEmailError: '',
      modalOtpError: '',
      modalLoading: false,
      altchaPayload: null,
      afterLoginPath: '/customer/dashboard',

      addAltchaEventListener: function () {
        window.alpineApp.$refs['appCustomer.altcha'].addEventListener('statechange', (event) => {
          if (event.detail.state === 'verifying') {
            this.buyNowDisabled = true;
          } else if (event.detail.state === 'verified') {
            this.buyNowDisabled = false;
            this.altchaPayload = event.detail.payload;
          }
        });
      },
      
      modalOpen() {
        this.modalIsOpen = true;
        this.modalStep = 1;
        this.modalOtpDigits = Array(6).fill('');
        this.modalEmailError = '';
        this.modalOtpError = '';
        document.body.style.overflow = 'hidden';

        const modalElement = document.getElementById('customer-login-modal');
        if (modalElement && window.bootstrap?.Modal) {
          window.bootstrap.Modal.getOrCreateInstance(modalElement).show();
        }

        window.alpineApp.$nextTick(() => {
          window.alpineApp.$refs['appCustomer.modalEmailInput']?.focus();
        });
      },
  
      modalClose() {
        this.modalIsOpen = false;
        this.modalEmail = '';
        this.modalOtpDigits = Array(6).fill('');
        this.modalStep = 1;
        this.modalEmailError = '';
        this.modalOtpError = '';

        document.body.style.overflow = 'auto';

        const modalElement = document.getElementById('customer-login-modal');
        if (modalElement && window.bootstrap?.Modal) {
          window.bootstrap.Modal.getOrCreateInstance(modalElement).hide();
        }
      },

      async modalRequestOtp() {
        this.modalEmailError = '';
        this.modalOtpError = '';
        this.modalLoading = true;
  
        try {
          const response = await fetch(`${window.apiBaseUrl}v1/customer-dashboard/request-otp`, {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email: this.modalEmail,
              shop_id: window.shopId,
              altcha: this.altchaPayload
            })
          });
  
          const data = await response.json();
  
          if (data.success) {
            this.modalStep = 2;
            setTimeout(() => {
              window.alpineApp.$refs['appCustomer.modalOtpInputs[0]'].focus();
            }, 10);
          } else {
            this.modalEmailError = data?.message || 'Failed to send OTP. Please try again.';
          }
        } catch (error) {
          this.modalEmailError = 'Network error. Please try again.';
        } finally {
          this.modalLoading = false;
        }
      },

      modalOtpHandleInput(index) {
        const input = this.modalOtpDigits[index];
        
        if (input === '' || /^\d$/.test(input)) {
          if (input && index < this.modalOtpDigits.length - 1) {
            window.alpineApp.$refs[`appCustomer.modalOtpInputs[${index + 1}]`].focus();
          }
        } else {
          this.modalOtpDigits[index] = '';
        }
      },
  
      modalOtpHandleKeyDown(index, event) {
        if (event.key === 'Backspace' && !this.modalOtpDigits[index] && index > 0) {
          window.alpineApp.$refs[`appCustomer.modalOtpInputs[${index - 1}]`].focus();
        }
      },
  
      modalOtpHandlePaste(event) {
        event.preventDefault();
        const pastedData = event.clipboardData.getData('text');

        if (/^\d+$/.test(pastedData)) {
          const newOtp = pastedData.split('').slice(0, this.modalOtpDigits.length);
          
          newOtp.forEach((digit, index) => {
            this.modalOtpDigits[index] = digit;
          });
  
          for (let i = newOtp.length; i < this.modalOtpDigits.length; i++) {
            this.modalOtpDigits[i] = '';
          }
  
          window.alpineApp.$refs[`appCustomer.modalOtpInputs[${this.modalOtpDigits.length - 1}]`].focus();
        }
      },
  
      async modalLogin() {
        const otp = this.modalOtpDigits.join('');

        if (otp.length !== 6) {
          this.modalOtpError = 'Invalid OTP.';
          return;
        }
  
        this.modalEmailError = '';
        this.modalOtpError = '';
        this.modalLoading = true;
  
        try {
          const formData = {
            email: this.modalEmail,
            otp: otp,
            shop_id: window.shopId,
          };

          const affiliate = localStorage.getItem('affiliate');
          if (affiliate) {
            formData.affiliate = affiliate;
          }

          const response = await fetch(`${window.apiBaseUrl}v1/customer-dashboard/login`, {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData)
          });
  
          const data = await response.json();
  
          if (data.token) {
            Cookies.set('shop_customer_token', data.token, { expires: 30, path: '/' });
            window.location.href = this.afterLoginPath || '/customer/dashboard';
          } else {
            this.modalOtpError = data?.message || 'Invalid credentials.';
          }
        } catch (error) {
          console.error(error);
          this.modalOtpError = 'Network error. Please try again.';
        } finally {
          this.modalLoading = false;
        }
      },

      loginOrRedirect() {
        if (window.shopCustomer) {
          window.location.href = '/customer/dashboard';
        } else {
          this.modalOpen();
        }
      },

      async logout() {
        const token = Cookies.get('shop_customer_token');

        if (!token) {
          return;
        }

        try {
          fetch(`${window.apiBaseUrl}v1/customer-dashboard/logout`, {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            }
          });
        } catch (error) {
          console.error('Logout error', error);
        }

        Cookies.remove('shop_customer_token');
        window.location.href = '/';
      },

      deleteModalLoading: false,

      async deleteAccount() {
        const token = Cookies.get('shop_customer_token');

        if (!token) {
          return;
        }

        this.deleteModalLoading = true;
        
        try {
          const response = await fetch(`${window.apiBaseUrl}v1/customer-dashboard/delete-account`, {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });

          const data = await response.json();
          
          if (data.success) {
            Cookies.remove('shop_customer_token');
            window.location.href = '/';
          } else {
            console.error('Delete account error', data);
            alert(data.message || 'Failed to delete account. Please try again.');
          }
        } catch (error) {
          console.error('Delete account error', error);
          alert('Network error. Please try again.');
        } finally {
          this.deleteModalLoading = false;
        }
      },

      init() {
        if (window.alpineApp.$refs['appCustomer.altcha']) {
          this.addAltchaEventListener();
        }
        
        if (window.alpineApp.$refs['appCustomer.modalOtpInputs[0]']) {
          window.alpineApp.$refs['appCustomer.modalOtpInputs[0]'].addEventListener('paste', (event) => this.modalOtpHandlePaste(event));
        }

        const modalElement = document.getElementById('customer-login-modal');
        if (modalElement) {
          modalElement.addEventListener('hidden.bs.modal', () => {
            this.modalIsOpen = false;
            this.modalStep = 1;
            this.modalEmail = '';
            this.modalEmailError = '';
            this.modalOtpError = '';
            this.modalOtpDigits = Array(6).fill('');
            document.body.style.overflow = 'auto';
          });
        }

        const urlParams = new URLSearchParams(window.location.search);
        
        if (urlParams.get('login') === '1') {
          this.modalOpen();

          const back = urlParams.get('back');
          if (['dashboard', 'invoices', 'tickets', 'balance'].includes(back)) {
            urlParams.delete('login');
            urlParams.delete('back');
            this.afterLoginPath = `/customer/${back}?${urlParams.toString()}`;
          }
        }

        const affiliate = urlParams.get('a');
        if (affiliate) {
          localStorage.setItem('affiliate', affiliate);
        }
      }
    },

    appTickets: {
      invoiceId: '',
      subject: '',
      message: '',
      error: '',
      loading: false,

      modalOpen(invoiceId = '') {
        $('#ticket-create-modal').modal('show');
        this.invoiceId = invoiceId;
        document.body.style.overflow = 'hidden';

        window.alpineApp.$nextTick(() => {
          window.alpineApp.$refs['appTickets.subjectInput'].focus();
        });
      },

      modalClose() {
        $('#ticket-create-modal').modal('hide');
        
        setTimeout(() => {
          this.invoiceId = '';
          this.subject = '';
          this.message = '';
          this.error = '';
          this.loading = false;
        }, 300);

        document.body.style.overflow = 'auto';
      },

      async submitTicket() {
        const token = Cookies.get('shop_customer_token');

        if (!token) {
          return;
        }

        this.error = '';
        this.loading = true;

        try {
          const response = await fetch(`${window.apiBaseUrl}v1/customer-dashboard/tickets`, {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              invoice_id: this.invoiceId,
              subject: this.subject,
              content: this.message
            })
          });

          const data = await response.json();

          if (data.success) {
            this.modalClose();
            window.location.href = `/customer/tickets/${data?.ticket?.id}`;
          } else {
            this.error = data?.message || 'Failed to create ticket. Please try again.';
          }
        } catch (error) {
          this.error = 'Network error. Please try again.';
          console.error('Ticket creation error:', error);
        } finally {
          this.loading = false;
        }
      },

      init() {
        const urlParams = new URLSearchParams(window.location.search);
        const ticketInvoiceId = urlParams.get('ticket-invoice-id');
        if (ticketInvoiceId) {
          this.modalOpen(ticketInvoiceId);
        }
      }
    },

    appMaintenance: {
      modalPassword: '',
      modalError: '',
      modalLoading: false,
      
      modalOpen() {
        $('#maintenance-login-modal').modal('show');

        // document.body.style.overflow = 'hidden';

        window.alpineApp.$nextTick(() => {
          window.alpineApp.$refs['appMaintenance.modalPasswordInput'].focus();
        });
      },

      modalClose() {
        setTimeout(() => {
          this.modalPassword = '';
          this.modalError = '';
        }, 300); // Transition

        // document.body.style.overflow = 'auto';
      },

      async modalLogin() {
        this.modalError = '';
        this.modalOtpError = '';
        this.modalLoading = true;

        try {
          const response = await fetch('/maintenance', {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
            },
            credentials: 'same-origin',
            body: JSON.stringify({
              password: this.modalPassword,
            })
          });

          const data = await response.json();

          if (data.success) {
            window.location.href = '/';
          } else {
            this.modalError = data?.message || 'Failed to login. Please try again.';
            this.modalLoading = false;
          }
        } catch (error) {
          this.modalError = 'Network error. Please try again.';
          this.modalLoading = false;
        }
      },
    },

    init: function () {
      window.alpineApp = this;

      this.appCurrency.init();
      this.appCart.init();
      this.appCustomer.init();
      this.appTickets.init();
    }
  }));
});

function snow(config = {}) {
  const settings = {
    count: config.count || 200,
    minSize: config.minSize || 0.5,
    maxSize: config.maxSize || 1.0,
    minSpeed: config.minSpeed || 10,
    maxSpeed: config.maxSpeed || 30,
  };

  const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

  let html = '', css = '';

  for (let i = 1; i < settings.count; i++) {
    html += '<i class="snowflake"></i>';
    
    const sizeMultiplier = settings.minSize + (Math.random() * (settings.maxSize - settings.minSize));
    const rndX = (rand(0, 1000000) * 0.0001);
    const rndO = rand(-100000, 100000) * 0.0001;
    const rndT = (rand(3, 8) * 10).toFixed(2);
    const rndS = (sizeMultiplier * rand(0, 10000) * 0.0001).toFixed(2);
    const animationDuration = rand(settings.minSpeed, settings.maxSpeed);
    
    css += '.snowflake:nth-child(' + i + ') {' +
      'opacity: ' + (rand(1, 10000) * 0.0001).toFixed(2) + ';' +
      'transform: translate(' + rndX.toFixed(2) + 'vw, -10px) scale(' + rndS + ');' +
      'animation: fall-' + i + ' ' + animationDuration + 's -' + rand(0, 30) + 's linear infinite' +
    '}' +
    '@keyframes fall-' + i + ' {' +
      rndT + '% {' +
        'transform: translate(' + (rndX + rndO).toFixed(2) + 'vw, ' + rndT + 'vh) scale(' + rndS + ')' +
      '}' +
      'to {' +
        'transform: translate(' + (rndX + (rndO / 2)).toFixed(2) + 'vw, 105vh) scale(' + rndS + ')' +
      '}' +
    '}';
  }

  document.getElementById('snow').innerHTML = html;

  const style = document.createElement('style');
  style.appendChild(document.createTextNode(css));
  document.head.appendChild(style);
}

document.addEventListener('DOMContentLoaded', () => {

  // Keep only the first customer modal instance if duplicated by pasted sections.
  document.querySelectorAll('#customer-login-modal').forEach((modal, index) => {
    if (index > 0) {
      modal.remove();
    }
  });

  // Hide stray login buttons outside the navbar/modals.
  document.querySelectorAll('a, button').forEach((element) => {
    const text = (element.textContent || '').trim().replace(/\s+/g, ' ');
    if (/^log ?in$/i.test(text) && !element.closest('.hb-navbar') && !element.closest('.modal')) {
      element.style.display = 'none';
    }
  });

  const mobileActions = navbar.querySelector('.d-flex.gap-2.align-items-center');
  if (!mobileActions) {
    return;
  }

  if (!mobileActions.querySelector('.nav-mobile-login')) {
    const loginButton = document.createElement('button');
    loginButton.type = 'button';
    loginButton.className = 'nav-mobile-utility nav-mobile-login d-lg-none';
    loginButton.textContent = 'Login';
    loginButton.addEventListener('click', () => {
      if (window.alpineApp?.appCustomer) {
        window.alpineApp.appCustomer.loginOrRedirect();
      } else {
        document.querySelector('[data-bs-target="#customer-login-modal"]')?.click();
      }
    });
    const toggler = mobileActions.querySelector('.navbar-toggler');
    mobileActions.insertBefore(loginButton, toggler || null);
  }

  if (!mobileActions.querySelector('.nav-mobile-currency')) {
    const sourceSelector = navbar.querySelector('.currency-selector select');
    if (sourceSelector) {
      const wrapper = document.createElement('div');
      wrapper.className = 'currency-selector nav-mobile-utility nav-mobile-currency d-lg-none';
      wrapper.innerHTML = sourceSelector.outerHTML;
      const toggler = mobileActions.querySelector('.navbar-toggler');
      mobileActions.insertBefore(wrapper, toggler || null);
    }
  }
});