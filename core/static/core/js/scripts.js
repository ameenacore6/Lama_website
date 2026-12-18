
document.addEventListener("DOMContentLoaded", function () {

  // 1. Date helpers used by the availability calendar

  const MAX_BOOKING_DAYS = 5;

  function formatIsoDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return year + "-" + month + "-" + day;
  }

  function parseIsoDate(value) {
    if (!value || typeof value !== "string") {
      return null;
    }

    const parts = value.split("-");

    if (parts.length !== 3) {
      return null;
    }

    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);

    const date = new Date(year, month, day);

    if (
      Number.isNaN(date.getTime()) ||
      date.getFullYear() !== year ||
      date.getMonth() !== month ||
      date.getDate() !== day
    ) {
      return null;
    }

    return date;
  }

  function evaluateDateRange(startIso, endIso) {
    if (!startIso) {
      return {
        valid: true,
        numDays: 1,
        dates: [],
        error: ""
      };
    }

    const effectiveEnd = endIso || startIso;
    const startDate = parseIsoDate(startIso);
    const endDate = parseIsoDate(effectiveEnd);

    if (!startDate || !endDate) {
      return {
        valid: false,
        numDays: 1,
        dates: [],
        error: "Please enter valid start and end dates."
      };
    }

    const difference = Math.round(
      (endDate.getTime() - startDate.getTime()) /
      (1000 * 60 * 60 * 24)
    );

    if (difference < 0) {
      return {
        valid: false,
        numDays: 1,
        dates: [],
        error: "End Date cannot be earlier than Start Date."
      };
    }

    const numDays = difference + 1;

    if (numDays > MAX_BOOKING_DAYS) {
      return {
        valid: false,
        numDays: numDays,
        dates: [],
        error: "You can book a maximum of 5 consecutive days."
      };
    }

    const dates = [];
    const current = new Date(startDate);

    while (current <= endDate) {
      dates.push(formatIsoDate(current));
      current.setDate(current.getDate() + 1);
    }

    return {
      valid: true,
      numDays: numDays,
      dates: dates,
      error: ""
    };
  }


  // 2. Availability calendar on the hall details page

  const calendarWidget = document.getElementById(
    "lama-availability-calendar"
  );

  if (calendarWidget) {
    const monthLabel = document.getElementById("cal-month-label");
    const grid = document.getElementById("cal-days-grid");
    const previousButton = document.getElementById("cal-prev-month");
    const nextButton = document.getElementById("cal-next-month");
    const selectedReadout = document.getElementById(
      "cal-selected-readout"
    );
    const bookButton = document.getElementById(
      "btn-book-selected-hall"
    );
    const unavailableData = document.getElementById(
      "hall-unavailable-json"
    );

    // Only initialise the calendar if its main elements exist.
    if (monthLabel && grid && previousButton && nextButton) {

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const todayIso = formatIsoDate(today);

      let viewYear = today.getFullYear();
      let viewMonth = today.getMonth();

      let selectedStart = "";
      let selectedEnd = "";
      let calendarMessage = "";

      function getUnavailableDates() {
        if (!unavailableData) {
          return null;
        }

        try {
          const dates = JSON.parse(unavailableData.textContent);
          return new Set(Array.isArray(dates) ? dates : []);
        } catch (error) {
          console.error("Could not read unavailable dates:", error);
          return new Set();
        }
      }

      function updateSelectedDisplay() {
        const range = evaluateDateRange(
          selectedStart,
          selectedEnd || selectedStart
        );

        if (selectedReadout) {
          if (calendarMessage) {
            selectedReadout.textContent = calendarMessage;
          } else if (selectedStart && range.valid) {
            if (range.numDays === 1) {
              selectedReadout.textContent =
                "Selected: " + selectedStart + " (1 day)";
            } else {
              selectedReadout.textContent =
                "Selected: " + selectedStart + " to " +
                selectedEnd + " (" + range.numDays +
                " consecutive days)";
            }
          } else if (range.error) {
            selectedReadout.textContent = range.error;
          } else {
            selectedReadout.textContent =
              "Select an available date to begin your booking.";
          }
        }

        if (bookButton) {
          const baseUrl = bookButton.dataset.baseUrl || "";

          if (selectedStart) {
            const separator = baseUrl.includes("?") ? "&" : "?";

            let targetUrl =
              baseUrl + separator + "date=" +
              encodeURIComponent(selectedStart);

            if (selectedEnd && selectedEnd !== selectedStart) {
              targetUrl += "&end_date=" +
                encodeURIComponent(selectedEnd);
            }

            bookButton.href = targetUrl;
          } else {
            bookButton.href = baseUrl;
          }
        }
      }

      function renderCalendar() {
        const monthNames = [
          "January", "February", "March", "April",
          "May", "June", "July", "August",
          "September", "October", "November", "December"
        ];

        monthLabel.textContent =
          monthNames[viewMonth] + " " + viewYear;

        grid.innerHTML = "";

        const unavailableDates = getUnavailableDates();

        if (unavailableDates === null) {
          grid.innerHTML =
            '<div class="small text-muted-lama py-2" ' +
            'style="grid-column: span 7;">' +
            "Availability information is unavailable." +
            "</div>";

          updateSelectedDisplay();
          return;
        }

        const range = evaluateDateRange(
          selectedStart,
          selectedEnd || selectedStart
        );

        const selectedDates = new Set(
          range.valid ? range.dates : []
        );

        const firstDay = new Date(
          viewYear,
          viewMonth,
          1
        ).getDay();

        const daysInMonth = new Date(
          viewYear,
          viewMonth + 1,
          0
        ).getDate();

        // Empty spaces before the first day of the month.
        for (let i = 0; i < firstDay; i++) {
          const spacer = document.createElement("div");
          grid.appendChild(spacer);
        }

        for (let day = 1; day <= daysInMonth; day++) {
          const date = new Date(viewYear, viewMonth, day);
          const iso = formatIsoDate(date);

          const button = document.createElement("button");
          button.type = "button";
          button.className = "lama-cal-day";
          button.textContent = String(day);

          if (iso < todayIso) {
            button.classList.add("is-past");
            button.disabled = true;
            button.title = "Past date";
          } else if (unavailableDates.has(iso)) {
            button.classList.add("is-unavailable");
            button.disabled = true;
            button.title = "Unavailable";
          } else {
            if (
              iso === selectedStart ||
              (selectedEnd && iso === selectedEnd)
            ) {
              button.classList.add("is-selected");
            } else if (selectedDates.has(iso)) {
              button.classList.add("is-in-range");
            }

            button.title = "Available: " + iso;

            button.addEventListener("click", function () {
              calendarMessage = "";

              if (
                selectedStart &&
                selectedStart === selectedEnd &&
                iso > selectedStart
              ) {
                const candidate = evaluateDateRange(
                  selectedStart,
                  iso
                );

                if (!candidate.valid) {
                  selectedStart = iso;
                  selectedEnd = iso;

                  calendarMessage =
                    "Maximum booking length is 5 days. " +
                    "Your selection has been restarted.";
                } else {
                  const blockedDates = candidate.dates.filter(
                    function (dateValue) {
                      return unavailableDates.has(dateValue);
                    }
                  );

                  if (blockedDates.length > 0) {
                    selectedStart = iso;
                    selectedEnd = iso;

                    calendarMessage =
                      "Your selected range included unavailable dates. " +
                      "The new start date is " + iso + ".";
                  } else {
                    selectedEnd = iso;
                  }
                }
              } else {
                selectedStart = iso;
                selectedEnd = iso;
              }

              renderCalendar();
            });
          }

          grid.appendChild(button);
        }

        updateSelectedDisplay();
      }

      previousButton.addEventListener("click", function () {
        viewMonth--;

        if (viewMonth < 0) {
          viewMonth = 11;
          viewYear--;
        }

        renderCalendar();
      });

      nextButton.addEventListener("click", function () {
        viewMonth++;

        if (viewMonth > 11) {
          viewMonth = 0;
          viewYear++;
        }

        renderCalendar();
      });

      renderCalendar();
    }
  }


  // 3. Hall photo carousel and photo modal

  const hallCarousel = document.getElementById("hallPhotoCarousel");
  const modalPhoto = document.getElementById("hall-modal-photo");
  const modalCaption = document.getElementById("hall-modal-caption");

  const thumbnailButtons = document.querySelectorAll(
    ".lama-gallery-thumb-btn"
  );

  if (hallCarousel) {
    hallCarousel.addEventListener("slid.bs.carousel", function (event) {
      thumbnailButtons.forEach(function (button, index) {
        button.classList.toggle("is-active", index === event.to);
      });
    });
  }

  document.querySelectorAll("[data-modal-photo]").forEach(
    function (element) {
      element.addEventListener("click", function () {
        if (modalPhoto) {
          modalPhoto.src = element.dataset.modalPhoto;
          modalPhoto.alt = element.dataset.modalCaption || "";
        }

        if (modalCaption) {
          modalCaption.textContent =
            element.dataset.modalCaption || "";
        }
      });
    }
  );


  // 4. Hall owner image upload previews

  document.querySelectorAll("input[data-image-preview]").forEach(
    function (input) {
      const previewContainer = document.getElementById(
        input.dataset.imagePreview
      );

      if (!previewContainer) {
        return;
      }

      input.addEventListener("change", function () {
        previewContainer.innerHTML = "";

        const files = Array.from(input.files || []);

        files.slice(0, 8).forEach(function (file) {
          if (!file.type.startsWith("image/")) {
            return;
          }

          const item = document.createElement("div");
          item.className = "lama-upload-preview-item";

          const image = document.createElement("img");
          image.className = "lama-upload-preview-thumb";
          image.alt = file.name;

          const objectUrl = URL.createObjectURL(file);
          image.src = objectUrl;

          image.onload = function () {
            URL.revokeObjectURL(objectUrl);
          };

          const label = document.createElement("div");
          label.className =
            "text-muted-lama text-truncate";
          label.style.fontSize = "0.7rem";
          label.textContent = file.name;

          item.appendChild(image);
          item.appendChild(label);

          previewContainer.appendChild(item);
        });
      });
    }
  );


  // 5. Registration account type toggle

  const roleRadios = document.querySelectorAll(
    'input[name="account_type"], input[name="role"]'
  );

  const ownerFields = document.getElementById("owner-extra-fields");

  if (roleRadios.length && ownerFields) {
    function updateOwnerFields() {
      const selected = document.querySelector(
        'input[name="account_type"]:checked, input[name="role"]:checked'
      );

      const isOwner = selected && (
        selected.value === "hall_owner" ||
        selected.value === "owner"
      );

      ownerFields.classList.toggle("d-none", !isOwner);
    }

    roleRadios.forEach(function (radio) {
      radio.addEventListener("change", updateOwnerFields);
    });

    updateOwnerFields();
  }


  // 6. Registration password checklist

  const passwordInput =
    document.getElementById("id_password1") ||
    document.getElementById("id_signup_password");

  function updatePasswordRule(element, passed) {
    if (!element) {
      return;
    }

    element.classList.toggle("pw-rule-pass", passed);
    element.classList.toggle("pw-rule-pending", !passed);
  }

  if (passwordInput) {
    const lengthRule = document.getElementById("pw-rule-len");
    const uppercaseRule = document.getElementById("pw-rule-upper");
    const numberRule = document.getElementById("pw-rule-num");

    function updatePasswordChecklist() {
      const value = passwordInput.value;

      updatePasswordRule(lengthRule, value.length >= 8);
      updatePasswordRule(uppercaseRule, /[A-Z]/.test(value));
      updatePasswordRule(numberRule, /[0-9]/.test(value));
    }

    passwordInput.addEventListener(
      "input",
      updatePasswordChecklist
    );

    updatePasswordChecklist();
  }


  // 7. Show and hide password buttons

  document.querySelectorAll("[data-toggle-password]").forEach(
    function (button) {
      button.addEventListener("click", function () {
        const target = document.getElementById(
          button.dataset.togglePassword
        );

        if (!target) {
          return;
        }

        target.type =
          target.type === "password" ? "text" : "password";

        button.textContent =
          target.type === "password" ? "Show" : "Hide";
      });
    }
  );


  // 8. Print booking confirmation or receipt

  const printButton = document.getElementById("btn-print-receipt");

  if (printButton) {
    printButton.addEventListener("click", function () {
      window.print();
    });
  }


  // 9. Confirmation modal for important actions

  const confirmModalElement = document.getElementById(
    "lamaConfirmModal"
  );

  if (
    confirmModalElement &&
    typeof window.bootstrap !== "undefined"
  ) {
    const confirmModal = new window.bootstrap.Modal(
      confirmModalElement
    );

    const titleElement = document.getElementById(
      "lamaConfirmTitle"
    );

    const messageElement = document.getElementById(
      "lamaConfirmMessage"
    );

    const warningElement = document.getElementById(
      "lamaConfirmWarning"
    );

    const proceedButton = document.getElementById(
      "lamaConfirmProceedBtn"
    );

    const cancelButton = document.getElementById(
      "lamaConfirmCancelBtn"
    );

    let pendingForm = null;

    document.querySelectorAll("form[data-confirm-form]").forEach(
      function (form) {
        form.addEventListener("submit", function (event) {

          // Allow the form to continue after confirmation.
          if (form.dataset.confirmed === "true") {
            form.dataset.confirmed = "false";
            return;
          }

          event.preventDefault();
          pendingForm = form;

          if (titleElement) {
            titleElement.textContent =
              form.dataset.confirmTitle || "Confirm Action";
          }

          if (messageElement) {
            messageElement.textContent =
              form.dataset.confirmMessage ||
              "Are you sure you want to continue?";
          }

          if (warningElement) {
            const warning = form.dataset.confirmWarning || "";

            warningElement.textContent = warning;
            warningElement.classList.toggle(
              "d-none",
              !warning
            );
          }

          if (proceedButton) {
            proceedButton.textContent =
              form.dataset.confirmBtn || "Confirm";
          }

          if (cancelButton) {
            cancelButton.textContent =
              form.dataset.confirmCancel || "Go Back";
          }

          confirmModal.show();
        });
      }
    );

    if (proceedButton) {
      proceedButton.addEventListener("click", function () {
        if (!pendingForm) {
          return;
        }

        const form = pendingForm;
        pendingForm = null;

        confirmModal.hide();

        // requestSubmit preserves normal browser form validation.
        form.dataset.confirmed = "true";
        form.requestSubmit();
      });
    }
  }


  // 10. Receipt download feedback notice

  const liveNotice = document.getElementById("lama-live-notice");

  if (liveNotice) {
    document.querySelectorAll("[data-download-feedback]").forEach(
      function (link) {
        link.addEventListener("click", function () {
          const message =
            link.dataset.downloadFeedback ||
            "Your receipt download has started.";

          liveNotice.innerHTML = "";

          const alert = document.createElement("div");

          alert.className =
            "alert lama-alert lama-alert-success " +
            "alert-dismissible fade show d-flex " +
            "align-items-start gap-2 mb-2";

          alert.setAttribute("role", "alert");

          const icon = document.createElement("span");
          icon.className = "lama-alert-icon";
          icon.innerHTML =
            '<i class="fa-solid fa-file-arrow-down"></i>';

          const text = document.createElement("div");
          text.className = "small flex-grow-1";
          text.textContent = message;

          const closeButton = document.createElement("button");
          closeButton.type = "button";
          closeButton.className = "btn-close";
          closeButton.setAttribute("data-bs-dismiss", "alert");
          closeButton.setAttribute("aria-label", "Close");

          alert.appendChild(icon);
          alert.appendChild(text);
          alert.appendChild(closeButton);

          liveNotice.appendChild(alert);
          liveNotice.classList.remove("d-none");
        });
      }
    );
  }


  // 11. Scroll reveal animation

  const revealElements = document.querySelectorAll(".lama-reveal");

  if (revealElements.length) {
    const prefersReducedMotion =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (
      prefersReducedMotion ||
      typeof window.IntersectionObserver === "undefined"
    ) {
      revealElements.forEach(function (element) {
        element.classList.add("is-visible");
      });
    } else {
      const observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08 }
      );

      revealElements.forEach(function (element) {
        observer.observe(element);
      });
    }
  }


  // 12. Loading labels on form submit buttons

  document.querySelectorAll("form").forEach(function (form) {
    if (form.hasAttribute("data-confirm-form")) {
      return;
    }

    form.addEventListener("submit", function () {
      const button =
        form.querySelector(
          "button[type='submit'][data-loading-text]"
        ) ||
        (
          form.dataset.loadingText
            ? form.querySelector("button[type='submit']")
            : null
        );

      if (!button || button.disabled) {
        return;
      }

      const loadingText =
        button.dataset.loadingText || form.dataset.loadingText;

      if (!loadingText) {
        return;
      }

      button.disabled = true;
      button.textContent = loadingText;
    });
  });

});
