document.addEventListener("DOMContentLoaded", () => {

  const toggle = document.querySelector(".nav-toggle");
  const nav = document.querySelector(".nav-list");

  if (toggle) {
    toggle.onclick = () => {
      nav.classList.toggle("active");
    };
  }

  document.querySelectorAll(".mega > a").forEach(link => {
    link.onclick = (e) => {
      if (window.innerWidth < 900) {
        e.preventDefault();
        link.parentElement.classList.toggle("open");
      }
    };
  });

  // Theme Toggle Functionality
  const themeToggle = document.querySelector(".theme-toggle");
  const html = document.documentElement;
  
  // Get saved theme or default to light (check system preference)
  const getInitialTheme = () => {
    const saved = localStorage.getItem("theme");
    if (saved) return saved;
    // Check system preference
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  };
  
  const initialTheme = getInitialTheme();
  html.setAttribute("data-theme", initialTheme);
  
  if (themeToggle) {
    // Update toggle state based on current theme
    const updateToggleState = () => {
      const currentTheme = html.getAttribute("data-theme");
      // Toggle is already styled via CSS based on data-theme attribute
    };
    
    updateToggleState();
    
    themeToggle.addEventListener("click", () => {
      const currentTheme = html.getAttribute("data-theme");
      const newTheme = currentTheme === "dark" ? "light" : "dark";
      html.setAttribute("data-theme", newTheme);
      localStorage.setItem("theme", newTheme);
      updateToggleState();
    });
    
    // Listen for system theme changes
    if (window.matchMedia) {
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      mediaQuery.addEventListener("change", (e) => {
        // Only auto-switch if user hasn't manually set a preference
        if (!localStorage.getItem("theme")) {
          html.setAttribute("data-theme", e.matches ? "dark" : "light");
          updateToggleState();
        }
      });
    }
  }

  // Scroll Indicator Functionality
  const scrollIndicator = document.querySelector(".scroll-indicator");
  const scrollDots = document.querySelectorAll(".scroll-dot");
  
  if (scrollIndicator && scrollDots.length > 0) {
    const updateScrollIndicator = () => {
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;
      const documentHeight = document.documentElement.scrollHeight;
      const scrollPercentage = scrollTop / (documentHeight - windowHeight);
      
      // Calculate which dot should be active
      const activeIndex = Math.min(
        Math.floor(scrollPercentage * scrollDots.length),
        scrollDots.length - 1
      );
      
      scrollDots.forEach((dot, index) => {
        if (index === activeIndex) {
          dot.classList.add("active");
        } else {
          dot.classList.remove("active");
        }
      });
    };
    
    // Update on scroll
    window.addEventListener("scroll", updateScrollIndicator);
    // Initial update
    updateScrollIndicator();
  }

  // Chatbot Functionality
  const chatbotFloater = document.getElementById("chatbotFloater");
  const chatbotContainer = document.getElementById("chatbotContainer");
  const chatbotClose = document.getElementById("chatbotClose");
  const chatbotInput = document.getElementById("chatbotInput");
  const chatbotSend = document.getElementById("chatbotSend");
  const chatbotMessages = document.getElementById("chatbotMessages");

  // Open chatbot
  if (chatbotFloater && chatbotContainer) {
    chatbotFloater.addEventListener("click", () => {
      chatbotContainer.classList.add("open");
      chatbotFloater.classList.add("hidden");
      chatbotInput.focus();
    });
  }

  // Close chatbot
  if (chatbotClose && chatbotFloater && chatbotContainer) {
    chatbotClose.addEventListener("click", () => {
      chatbotContainer.classList.remove("open");
      chatbotFloater.classList.remove("hidden");
    });
  }

  // Send message
  const sendMessage = () => {
    const message = chatbotInput.value.trim();
    if (!message) return;

    // Add user message
    addMessage(message, "user");
    chatbotInput.value = "";

    // Simulate bot response (you can replace this with actual API call)
    setTimeout(() => {
      const botResponse = getBotResponse(message);
      addMessage(botResponse, "bot");
    }, 500);
  };

  const addMessage = (text, type) => {
    const messageDiv = document.createElement("div");
    messageDiv.className = `chatbot-message ${type}-message`;
    
    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.innerHTML = type === "bot" 
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20 2H4C2.9 2 2 2.9 2 4V22L6 18H20C21.1 18 22 17.1 22 16V4C22 2.9 21.1 2 20 2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20 21V19C20 17.9 19.1 17 18 17H6C4.9 17 4 17.9 4 19V21M16 7C16 9.2 14.2 11 12 11C9.8 11 8 9.2 8 7C8 4.8 9.8 3 12 3C14.2 3 16 4.8 16 7Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    
    const content = document.createElement("div");
    content.className = "message-content";
    const p = document.createElement("p");
    p.textContent = text;
    content.appendChild(p);
    
    messageDiv.appendChild(avatar);
    messageDiv.appendChild(content);
    
    chatbotMessages.appendChild(messageDiv);
    chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
  };

  const getBotResponse = (userMessage) => {
    const message = userMessage.toLowerCase();
    
    // Simple response logic (replace with actual API integration)
    if (message.includes("hello") || message.includes("hi") || message.includes("hey")) {
      return "Hello! I'm here to help you learn more about Trusty Bytes. What would you like to know?";
    } else if (message.includes("service") || message.includes("what") || message.includes("offer")) {
      return "We offer Agile Digital Engineering, Digital Reliability Services, and Launchpad Product Studio. Would you like to know more about any specific service?";
    } else if (message.includes("contact") || message.includes("email") || message.includes("phone")) {
      return "You can reach us through our contact page or email us directly. Would you like me to help you find our contact information?";
    } else if (message.includes("career") || message.includes("job") || message.includes("hiring")) {
      return "Great! We're always looking for talented individuals. Check out our Careers page for open positions. What role are you interested in?";
    } else if (message.includes("price") || message.includes("cost") || message.includes("pricing")) {
      return "Our pricing depends on the specific services and engagement model. Let me connect you with our sales team for a customized quote.";
    } else if (message.includes("thank") || message.includes("thanks")) {
      return "You're welcome! Is there anything else I can help you with?";
    } else {
      return "Thank you for your message! Our team will get back to you soon. In the meantime, feel free to explore our website or ask me any other questions.";
    }
  };

  if (chatbotSend && chatbotInput) {
    chatbotSend.addEventListener("click", sendMessage);
    chatbotInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        sendMessage();
      }
    });
  }

});
