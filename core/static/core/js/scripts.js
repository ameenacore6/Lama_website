
document.addEventListener("DOMContentLoaded", function () {
  // 1. Live Booking Cost, Multi-Day Duration (1-5 Days), Package & Capacity Preview
  const MAX_BOOKING_DAYS = 5;
  const hallSelect = document.getElementById("id_booking_hall");
  const packageSelect = document.getElementById("id_booking_package");
  const guestInput = document.getElementById("id_guests");
  const dateInput = document.getElementById("id_event_date");
  const endDateInput = document.getElementById("id_end_date");
  const serviceBoxes = document.querySelectorAll(".service-checkbox");
  const summaryBox = document.getElementById("booking-live-summary");
  const hallsJsonEl = document.getElementById("halls-pricing-json");
  const packagesJsonEl = document.getElementById("packages-pricing-json");
  const hallsMap = hallsJsonEl ? JSON.parse(hallsJsonEl.textContent) : {};
  const packagesMap = packagesJsonEl ? JSON.parse(packagesJsonEl.textContent) : {};

  // Helper: Format a local Date object as YYYY-MM-DD
  function formatIsoDate(d) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return yyyy + "-" + mm + "-" + dd;
  }

  // Helper: Parse YYYY-MM-DD safely into a local midnight Date object
  function parseIsoDate(isoStr) {
    if (!isoStr || typeof isoStr !== "string") return null;
    const parts = isoStr.split("-");
    if (parts.length !== 3) return null;
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return null;
    return new Date(year, month, day);
  }

  // Helper: Build all ISO dates between startIso and endIso (inclusive) and check 1-5 day rules
  function evaluateDateRange(startIso, endIso) {
    if (!startIso) {
      return { valid: true, numDays: 1, dates: [], error: "" };
    }
    const effectiveEndIso = endIso || startIso;
    const startObj = parseIsoDate(startIso);
    const endObj = parseIsoDate(effectiveEndIso);
    if (!startObj || !endObj) {
      return { valid: false, numDays: 1, dates: [], error: "Please enter valid Start and End dates." };
    }

    const diffMs = endObj.getTime() - startObj.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      return {
        valid: false,
        numDays: 1,
        dates: [],
        error: "End Date cannot be earlier than Start Date."
      };
    }

    const numDays = diffDays + 1;
    if (numDays > MAX_BOOKING_DAYS) {
      return {
        valid: false,
        numDays: numDays,
        dates: [],
        error: "You can book up to " + MAX_BOOKING_DAYS + " consecutive days at a time (currently " + numDays + " days selected)."
      };
    }

    const dates = [];
    const cursor = new Date(startObj.getTime());
    while (cursor <= endObj) {
      dates.push(formatIsoDate(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    return { valid: true, numDays: numDays, dates: dates, error: "" };
  }

  if (hallSelect && summaryBox) {
    function syncPackageIncludedServices() {
      const selectedPkg = packageSelect ? packagesMap[packageSelect.value] : null;
      const includedIds = new Set(
        selectedPkg ? selectedPkg.included_service_ids.map(String) : []
      );

      serviceBoxes.forEach(function (box) {
        const card = box.closest("[data-service-price]");
        const badge = card ? card.querySelector("[data-included-badge]") : null;
        const isIncluded = includedIds.has(String(box.value));

        if (isIncluded) {
          box.checked = false;
          box.disabled = true;
          if (badge) badge.classList.remove("d-none");
          if (card) card.classList.add("bg-cream");
        } else {
          box.disabled = false;
          if (badge) badge.classList.add("d-none");
          if (card) card.classList.remove("bg-cream");
        }
      });
    }

    function updateBookingEstimate() {
      syncPackageIncludedServices();

      const selectedHall = hallsMap[hallSelect.value];
      const selectedPkg = packageSelect ? packagesMap[packageSelect.value] : null;
      const includedIds = new Set(
        selectedPkg ? selectedPkg.included_service_ids.map(String) : []
      );

      const startIso = dateInput ? dateInput.value : "";
      const endIso = endDateInput ? (endDateInput.value || startIso) : startIso;
      const rangeInfo = evaluateDateRange(startIso, endIso);
      const effectiveDays = rangeInfo.valid ? rangeInfo.numDays : 1;

      // Check whether any date in the selected range is already booked or blocked
      let dateWarningMsg = rangeInfo.error;
      if (!dateWarningMsg && selectedHall && rangeInfo.dates.length) {
        const unavailableSet = new Set(selectedHall.unavailable_dates || []);
        const conflicts = rangeInfo.dates.filter(function (d) {
          return unavailableSet.has(d);
        });
        if (conflicts.length) {
          dateWarningMsg =
            "Unavailable date(s) inside your selected range: " +
            conflicts.join(", ") +
            ". Please choose open consecutive dates.";
        }
      }

      const dateWarningEl = document.getElementById("est-date-warning");
      if (dateWarningEl) {
        if (dateWarningMsg) {
          dateWarningEl.textContent = dateWarningMsg;
          dateWarningEl.classList.remove("d-none");
        } else {
          dateWarningEl.textContent = "";
          dateWarningEl.classList.add("d-none");
        }
      }

      const hallDailyPrice = selectedHall ? Number(selectedHall.price) : 0;
      const hallTotalPrice = hallDailyPrice * effectiveDays;
      const packagePrice = selectedPkg ? Number(selectedPkg.services_total) : 0;
      let optionalExtrasPrice = 0;

      serviceBoxes.forEach(function (box) {
        if (box.checked && !box.disabled && !includedIds.has(String(box.value))) {
          const card = box.closest("[data-service-price]");
          if (card) {
            optionalExtrasPrice += Number(card.dataset.servicePrice || 0);
          }
        }
      });

      const total = hallTotalPrice + packagePrice + optionalExtrasPrice;
      const dayLabel = effectiveDays === 1 ? "1 day" : effectiveDays + " days";

      document.getElementById("est-hall-name").textContent = selectedHall ? selectedHall.name : "Select a hall";
      document.getElementById("est-hall-price").textContent = "BHD " + hallTotalPrice.toFixed(2);
      document.getElementById("est-services-price").textContent = "BHD " + optionalExtrasPrice.toFixed(2);
      document.getElementById("est-total-price").textContent = "BHD " + total.toFixed(2);

      const rateLabelEl = document.getElementById("est-hall-rate-label");
      if (rateLabelEl) {
        if (selectedHall) {
          rateLabelEl.textContent = "Hall Rental (BHD " + hallDailyPrice.toFixed(2) + "/day × " + dayLabel + ")";
        } else {
          rateLabelEl.textContent = "Hall Rental (" + dayLabel + ")";
        }
      }

      const estStartEl = document.getElementById("est-start-date");
      const estEndEl = document.getElementById("est-end-date");
      const estDaysEl = document.getElementById("est-num-days");
      if (estStartEl) estStartEl.textContent = startIso || "Not selected";
      if (estEndEl) estEndEl.textContent = endIso || "Not selected";
      if (estDaysEl) estDaysEl.textContent = startIso ? (rangeInfo.numDays === 1 ? "1 day" : rangeInfo.numDays + " days") : "1 day";

      const pkgRow = document.getElementById("est-package-row");
      const pkgNameEl = document.getElementById("est-package-name");
      const pkgPriceEl = document.getElementById("est-package-price");
      const pkgInfoBox = document.getElementById("package-included-summary");
      const pkgInfoText = document.getElementById("package-included-list");

      if (selectedPkg) {
        if (pkgRow) pkgRow.classList.remove("d-none");
        if (pkgNameEl) pkgNameEl.textContent = selectedPkg.name;
        if (pkgPriceEl) pkgPriceEl.textContent = "BHD " + packagePrice.toFixed(2);
        if (pkgInfoBox && pkgInfoText) {
          pkgInfoText.textContent = selectedPkg.included_service_names.join(", ");
          pkgInfoBox.classList.remove("d-none");
        }
      } else {
        if (pkgRow) pkgRow.classList.add("d-none");
        if (pkgInfoBox) pkgInfoBox.classList.add("d-none");
      }

      const capHint = document.getElementById("est-capacity-warning");
      if (capHint && selectedHall && guestInput) {
        const guests = Number(guestInput.value || 0);
        if (guests > selectedHall.max_capacity) {
          capHint.textContent = "Heads up: Guest count exceeds " + selectedHall.max_capacity + " max capacity.";
          capHint.classList.remove("d-none");
        } else {
          capHint.classList.add("d-none");
        }
      }
    }

    if (packageSelect) {
      packageSelect.addEventListener("change", function () {
        const selectedPkg = packagesMap[packageSelect.value];
        if (selectedPkg && selectedPkg.hall_id) {
          hallSelect.value = String(selectedPkg.hall_id);
          hallSelect.dispatchEvent(new Event("change"));
        }
        updateBookingEstimate();
      });
    }

    hallSelect.addEventListener("change", updateBookingEstimate);
    if (guestInput) guestInput.addEventListener("input", updateBookingEstimate);
    if (dateInput) {
      dateInput.addEventListener("change", function () {
        // Default End Date to Start Date if empty or earlier than Start Date
        if (endDateInput && dateInput.value && (!endDateInput.value || endDateInput.value < dateInput.value)) {
          endDateInput.value = dateInput.value;
        }
        updateBookingEstimate();
      });
    }
    if (endDateInput) {
      endDateInput.addEventListener("change", updateBookingEstimate);
    }
    serviceBoxes.forEach(function (box) {
      box.addEventListener("change", updateBookingEstimate);
    });
    updateBookingEstimate();
  }

  // 2. Simple Interactive Multi-Day Availability Calendar (Hall Detail + Booking Page)
  const calendarWidget = document.getElementById("lama-availability-calendar");
  if (calendarWidget) {
    const monthLabel = document.getElementById("cal-month-label");
    const gridEl = document.getElementById("cal-days-grid");
    const prevBtn = document.getElementById("cal-prev-month");
    const nextBtn = document.getElementById("cal-next-month");
    const selectedReadout = document.getElementById("cal-selected-readout");
    const bookWithDateBtn = document.getElementById("btn-book-selected-hall");
    const singleHallUnavailableEl = document.getElementById("hall-unavailable-json");

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayIso = formatIsoDate(today);

    let viewYear = today.getFullYear();
    let viewMonth = today.getMonth();
    let selectedStartIso = dateInput && dateInput.value ? dateInput.value : "";
    let selectedEndIso = endDateInput && endDateInput.value ? endDateInput.value : selectedStartIso;
    let customCalendarMessage = "";

    if (selectedStartIso) {
      const parts = selectedStartIso.split("-");
      if (parts.length === 3) {
        viewYear = Number(parts[0]);
        viewMonth = Number(parts[1]) - 1;
      }
    }

    function getUnavailableSet() {
      if (hallSelect) {
        const selectedHall = hallsMap[hallSelect.value];
        if (!selectedHall) return null;
        return new Set(selectedHall.unavailable_dates || []);
      }
      if (singleHallUnavailableEl) {
        return new Set(JSON.parse(singleHallUnavailableEl.textContent));
      }
      return null;
    }

    function updateSelectedDisplay() {
      const rangeInfo = evaluateDateRange(selectedStartIso, selectedEndIso || selectedStartIso);

      if (selectedReadout) {
        if (customCalendarMessage) {
          selectedReadout.textContent = customCalendarMessage;
        } else if (selectedStartIso && rangeInfo.valid) {
          if (rangeInfo.numDays === 1) {
            selectedReadout.textContent =
              "Selected: " + selectedStartIso + " (1 day) — click another date within 5 days to extend, or keep 1 day.";
          } else {
            selectedReadout.textContent =
              "Selected: " + selectedStartIso + " to " + (selectedEndIso || selectedStartIso) +
              " (" + rangeInfo.numDays + " consecutive days)";
          }
        } else if (selectedStartIso && rangeInfo.error) {
          selectedReadout.textContent = rangeInfo.error;
        } else {
          selectedReadout.textContent =
            "Click an open date for Start Date, then optionally click an End Date (up to 5 days).";
        }
      }

      if (bookWithDateBtn) {
        const baseHref = bookWithDateBtn.dataset.baseUrl;
        if (selectedStartIso) {
          let targetHref = baseHref + "&date=" + encodeURIComponent(selectedStartIso);
          if (selectedEndIso && selectedEndIso !== selectedStartIso) {
            targetHref += "&end_date=" + encodeURIComponent(selectedEndIso);
          }
          bookWithDateBtn.href = targetHref;
        } else {
          bookWithDateBtn.href = baseHref;
        }
      }
    }

    function renderCalendar() {
      const monthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
      ];
      monthLabel.textContent = monthNames[viewMonth] + " " + viewYear;
      gridEl.innerHTML = "";

      const unavailableSet = getUnavailableSet();
      if (unavailableSet === null) {
        gridEl.innerHTML = '<div class="small text-muted-lama py-2" style="grid-column: span 7;">Select a hall above to view its booked and blocked dates.</div>';
        updateSelectedDisplay();
        return;
      }

      const rangeInfo = evaluateDateRange(selectedStartIso, selectedEndIso || selectedStartIso);
      const selectedRangeDates = new Set(rangeInfo.valid ? rangeInfo.dates : []);

      const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

      for (let i = 0; i < firstDayIndex; i++) {
        const spacer = document.createElement("div");
        gridEl.appendChild(spacer);
      }

      for (let day = 1; day <= daysInMonth; day++) {
        const cellDate = new Date(viewYear, viewMonth, day);
        const iso = formatIsoDate(cellDate);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "lama-cal-day";
        btn.textContent = String(day);

        if (iso < todayIso) {
          btn.classList.add("is-past");
          btn.disabled = true;
          btn.title = "Past date";
        } else if (unavailableSet.has(iso)) {
          btn.classList.add("is-unavailable");
          btn.disabled = true;
          btn.title = "Unavailable (owner hold or already booked)";
        } else {
          if (iso === selectedStartIso || (selectedEndIso && iso === selectedEndIso)) {
            btn.classList.add("is-selected");
          } else if (selectedRangeDates.has(iso)) {
            btn.classList.add("is-in-range");
          }
          btn.title = "Available to book: " + iso;
          btn.addEventListener("click", function () {
            customCalendarMessage = "";
            // If user already picked a single start date and clicks a later date, try to extend range up to 5 days
            if (selectedStartIso && selectedStartIso === selectedEndIso && iso > selectedStartIso) {
              const candidate = evaluateDateRange(selectedStartIso, iso);
              if (!candidate.valid) {
                // More than 5 days apart: start a fresh selection on the clicked date
                selectedStartIso = iso;
                selectedEndIso = iso;
                customCalendarMessage =
                  "Maximum booking length is " + MAX_BOOKING_DAYS + " consecutive days. Start Date reset to " + iso + ".";
              } else {
                const blockedInBetween = candidate.dates.filter(function (d) {
                  return unavailableSet.has(d);
                });
                if (blockedInBetween.length) {
                  selectedStartIso = iso;
                  selectedEndIso = iso;
                  customCalendarMessage =
                    "Cannot include unavailable date(s) (" + blockedInBetween.join(", ") + "). Start Date set to " + iso + ".";
                } else {
                  selectedEndIso = iso;
                }
              }
            } else {
              // Start a fresh 1-day selection on the clicked date
              selectedStartIso = iso;
              selectedEndIso = iso;
            }

            if (dateInput) {
              dateInput.value = selectedStartIso;
            }
            if (endDateInput) {
              endDateInput.value = selectedEndIso;
            }
            if (dateInput) {
              dateInput.dispatchEvent(new Event("change"));
            }
            if (endDateInput) {
              endDateInput.dispatchEvent(new Event("change"));
            }
            renderCalendar();
          });
        }
        gridEl.appendChild(btn);
      }

      updateSelectedDisplay();
    }

    prevBtn.addEventListener("click", function () {
      viewMonth -= 1;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear -= 1;
      }
      renderCalendar();
    });

    nextBtn.addEventListener("click", function () {
      viewMonth += 1;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear += 1;
      }
      renderCalendar();
    });

    if (hallSelect) {
      hallSelect.addEventListener("change", renderCalendar);
    }
    if (dateInput) {
      dateInput.addEventListener("change", function () {
        customCalendarMessage = "";
        selectedStartIso = dateInput.value;
        if (endDateInput && endDateInput.value) {
          selectedEndIso = endDateInput.value;
        } else {
          selectedEndIso = selectedStartIso;
        }
        renderCalendar();
      });
    }
    if (endDateInput) {
      endDateInput.addEventListener("change", function () {
        customCalendarMessage = "";
        selectedEndIso = endDateInput.value || selectedStartIso;
        renderCalendar();
      });
    }

    renderCalendar();
  }

  // 3. Bootstrap Carousel Thumbnail Sync & Full-Size Modal Zoom on Hall Detail Page
  const hallCarousel = document.getElementById("hallPhotoCarousel");
  const modalPhoto = document.getElementById("hall-modal-photo");
  const modalCaption = document.getElementById("hall-modal-caption");
  const thumbBtns = document.querySelectorAll(".lama-gallery-thumb-btn");

  if (hallCarousel) {
    hallCarousel.addEventListener("slid.bs.carousel", function (event) {
      const activeIdx = event.to;
      thumbBtns.forEach(function (btn, idx) {
        btn.classList.toggle("is-active", idx === activeIdx);
      });
    });
  }

  document.querySelectorAll("[data-modal-photo]").forEach(function (el) {
    el.addEventListener("click", function () {
      if (modalPhoto) {
        modalPhoto.src = el.dataset.modalPhoto;
        modalPhoto.alt = el.dataset.modalCaption || "";
      }
      if (modalCaption) {
        modalCaption.textContent = el.dataset.modalCaption || "";
      }
    });
  });

  // 4. Hall Owner Multi-Image Upload Preview
  document.querySelectorAll("input[data-image-preview]").forEach(function (input) {
    const previewContainer = document.getElementById(input.dataset.imagePreview);
    if (!previewContainer) return;

    input.addEventListener("change", function () {
      previewContainer.innerHTML = "";
      const files = Array.from(input.files || []);
      if (!files.length) return;

      files.slice(0, 8).forEach(function (file) {
        const item = document.createElement("div");
        item.className = "lama-upload-preview-item";

        const img = document.createElement("img");
        img.className = "lama-upload-preview-thumb";
        img.alt = file.name;
        const objUrl = URL.createObjectURL(file);
        img.src = objUrl;
        img.onload = function () {
          URL.revokeObjectURL(objUrl);
        };

        const label = document.createElement("div");
        label.className = "text-muted-lama text-truncate";
        label.style.fontSize = "0.7rem";
        label.textContent = file.name;

        item.appendChild(img);
        item.appendChild(label);
        previewContainer.appendChild(item);
      });
    });
  });

  // 5. Signup Role Toggle (Show owner business fields only for Hall Owners)
  const roleRadios = document.querySelectorAll('input[name="role"]');
  const ownerFieldsBox = document.getElementById("owner-extra-fields");
  if (roleRadios.length && ownerFieldsBox) {
    function toggleOwnerFields() {
      const selected = document.querySelector('input[name="role"]:checked');
      if (selected && selected.value === "owner") {
        ownerFieldsBox.classList.remove("d-none");
      } else {
        ownerFieldsBox.classList.add("d-none");
      }
    }
    roleRadios.forEach(function (radio) {
      radio.addEventListener("change", toggleOwnerFields);
    });
    toggleOwnerFields();
  }

  // 6. Signup Live Password Checklist
  const pwInput = document.getElementById("id_signup_password");
  if (pwInput) {
    const ruleLen = document.getElementById("pw-rule-len");
    const ruleUpper = document.getElementById("pw-rule-upper");
    const ruleNum = document.getElementById("pw-rule-num");

    pwInput.addEventListener("input", function () {
      const val = pwInput.value;
      updateRule(ruleLen, val.length >= 8);
      updateRule(ruleUpper, /[A-Z]/.test(val));
      updateRule(ruleNum, /[0-9]/.test(val));
    });
  }

  function updateRule(el, passed) {
    if (!el) return;
    el.classList.toggle("pw-rule-pass", passed);
    el.classList.toggle("pw-rule-pending", !passed);
  }

  // 7. Show/Hide Password Toggle Button
  document.querySelectorAll("[data-toggle-password]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const target = document.getElementById(btn.dataset.togglePassword);
      if (!target) return;
      target.type = target.type === "password" ? "text" : "password";
      btn.textContent = target.type === "password" ? "Show" : "Hide";
    });
  });

  // 8. Print Confirmation / Receipt Action
  const printBtn = document.getElementById("btn-print-receipt");
  if (printBtn) {
    printBtn.addEventListener("click", function () {
      window.print();
    });
  }

  // 9. Live Visual Booking Progress Indicator (Steps 1-4 on book.html)
  const bookingStepper = document.getElementById("lama-booking-stepper");
  if (bookingStepper && hallSelect && dateInput) {
    const stepItems = bookingStepper.querySelectorAll(".lama-step");
    const nameInput = document.getElementById("id_customer_name");
    const emailInput = document.getElementById("id_customer_email");
    const phoneInput = document.getElementById("id_customer_phone");
    const guestsField = document.getElementById("id_guests");
    let interactedWithExtras = false;
    let interactedWithDetails = false;

    function updateBookingStepper() {
      const hasHall = Boolean(hallSelect.value);
      const hasDate = Boolean(dateInput.value);
      const hasPackageOrService = Boolean(
        (packageSelect && packageSelect.value) ||
        Array.from(serviceBoxes).some(function (box) { return box.checked; })
      );
      const hasDetails = Boolean(
        nameInput && nameInput.value.trim() &&
        emailInput && emailInput.value.trim() &&
        phoneInput && phoneInput.value.trim() &&
        guestsField && guestsField.value.trim()
      );

      // Determine which step (1-4) is currently active on the booking page
      let activeStep = 1;
      if (hasHall && !hasDate) {
        activeStep = 2;
      } else if (hasHall && hasDate && !(interactedWithDetails || hasPackageOrService || interactedWithExtras)) {
        activeStep = 3;
      } else if (hasHall && hasDate) {
        activeStep = 4;
      }

      stepItems.forEach(function (item) {
        const stepNum = Number(item.dataset.step);
        const circle = item.querySelector(".lama-step-circle");
        item.classList.remove("is-completed", "is-active");

        const isCompleted =
          stepNum < activeStep ||
          (stepNum === 4 && hasHall && hasDate && hasDetails && interactedWithDetails);

        if (stepNum === activeStep) {
          item.classList.add("is-active");
          if (circle) circle.textContent = String(stepNum);
        } else if (isCompleted && stepNum <= 4) {
          item.classList.add("is-completed");
          if (circle) {
            circle.innerHTML = '<i class="fa-solid fa-check"></i>';
          }
        } else {
          if (circle) circle.textContent = String(stepNum);
        }
      });
    }

    hallSelect.addEventListener("change", updateBookingStepper);
    dateInput.addEventListener("change", updateBookingStepper);
    if (packageSelect) {
      packageSelect.addEventListener("change", function () {
        interactedWithExtras = true;
        updateBookingStepper();
      });
    }
    serviceBoxes.forEach(function (box) {
      box.addEventListener("change", function () {
        interactedWithExtras = true;
        updateBookingStepper();
      });
    });
    [nameInput, emailInput, phoneInput, guestsField].forEach(function (field) {
      if (!field) return;
      field.addEventListener("focus", function () {
        interactedWithDetails = true;
        updateBookingStepper();
      });
      field.addEventListener("input", updateBookingStepper);
    });

    updateBookingStepper();
  }

  // 10. Reusable Bootstrap 5 Confirmation Modal for Important & Destructive Actions
  const confirmModalEl = document.getElementById("lamaConfirmModal");
  if (confirmModalEl && typeof window.bootstrap !== "undefined") {
    const confirmModal = new window.bootstrap.Modal(confirmModalEl);
    const titleEl = document.getElementById("lamaConfirmTitle");
    const messageEl = document.getElementById("lamaConfirmMessage");
    const warningEl = document.getElementById("lamaConfirmWarning");
    const proceedBtn = document.getElementById("lamaConfirmProceedBtn");
    const cancelBtn = document.getElementById("lamaConfirmCancelBtn");
    let pendingForm = null;

    document.querySelectorAll("form[data-confirm-form]").forEach(function (form) {
      form.addEventListener("submit", function (event) {
        if (form.dataset.confirmed === "true") {
          form.dataset.confirmed = "false";
          return;
        }
        event.preventDefault();
        pendingForm = form;

        if (titleEl) {
          titleEl.textContent = form.dataset.confirmTitle || "Confirm Action";
        }
        if (messageEl) {
          messageEl.textContent = form.dataset.confirmMessage || "Are you sure you want to continue?";
        }
        if (warningEl) {
          const warnText = form.dataset.confirmWarning || "";
          if (warnText) {
            warningEl.textContent = warnText;
            warningEl.classList.remove("d-none");
          } else {
            warningEl.textContent = "";
            warningEl.classList.add("d-none");
          }
        }
        if (proceedBtn) {
          proceedBtn.textContent = form.dataset.confirmBtn || "Confirm";
        }
        if (cancelBtn) {
          cancelBtn.textContent = form.dataset.confirmCancel || "Go Back";
        }
        confirmModal.show();
      });
    });

    if (proceedBtn) {
      proceedBtn.addEventListener("click", function () {
        if (!pendingForm) return;
        const formToSubmit = pendingForm;
        pendingForm = null;
        formToSubmit.dataset.confirmed = "true";
        confirmModal.hide();
        formToSubmit.submit();
      });
    }
  }

  // 13. Brief Client-Side Notice When Downloading a Receipt File
  const liveNoticeEl = document.getElementById("lama-live-notice");
  if (liveNoticeEl) {
    document.querySelectorAll("[data-download-feedback]").forEach(function (link) {
      link.addEventListener("click", function () {
        const msg = link.dataset.downloadFeedback || "Your receipt download has started.";
        liveNoticeEl.innerHTML = "";

        const alertDiv = document.createElement("div");
        alertDiv.className = "alert lama-alert lama-alert-success alert-dismissible fade show d-flex align-items-start gap-2 mb-2";
        alertDiv.setAttribute("role", "alert");

        const iconSpan = document.createElement("span");
        iconSpan.className = "lama-alert-icon";
        iconSpan.innerHTML = '<i class="fa-solid fa-file-arrow-down"></i>';

        const textDiv = document.createElement("div");
        textDiv.className = "small flex-grow-1";
        textDiv.textContent = msg;

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "btn-close";
        closeBtn.setAttribute("data-bs-dismiss", "alert");
        closeBtn.setAttribute("aria-label", "Close");

        alertDiv.appendChild(iconSpan);
        alertDiv.appendChild(textDiv);
        alertDiv.appendChild(closeBtn);
        liveNoticeEl.appendChild(alertDiv);
        liveNoticeEl.classList.remove("d-none");
      });
    });
  }

  // 14. Subtle Scroll-Reveal for Editorial Sections (respects reduced motion)
  const revealEls = document.querySelectorAll(".lama-reveal");
  if (revealEls.length) {
    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || typeof window.IntersectionObserver === "undefined") {
      revealEls.forEach(function (el) {
        el.classList.add("is-visible");
      });
    } else {
      const observer = new window.IntersectionObserver(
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
      revealEls.forEach(function (el) {
        observer.observe(el);
      });
    }
  }

  // 15. Subtle Loading Label on Primary Submit Buttons (opt-in via data-loading-text on form or button)
  document.querySelectorAll("form").forEach(function (form) {
    if (form.hasAttribute("data-confirm-form")) return;
    form.addEventListener("submit", function () {
      const btn =
        form.querySelector("button[type='submit'][data-loading-text]") ||
        (form.dataset.loadingText ? form.querySelector("button[type='submit']") : null);
      if (!btn || btn.disabled) return;
      const loadingLabel = btn.dataset.loadingText || form.dataset.loadingText;
      if (!loadingLabel) return;
      btn.disabled = true;
      btn.textContent = loadingLabel;
    });
  });
document.addEventListener("DOMContentLoaded", function () {
  // 1. Live Booking Cost, Multi-Day Duration (1-5 Days), Package & Capacity Preview
  const MAX_BOOKING_DAYS = 5;
  const hallSelect = document.getElementById("id_booking_hall");
  const packageSelect = document.getElementById("id_booking_package");
  const guestInput = document.getElementById("id_guests");
  const dateInput = document.getElementById("id_event_date");
  const endDateInput = document.getElementById("id_end_date");
  const serviceBoxes = document.querySelectorAll(".service-checkbox");
  const summaryBox = document.getElementById("booking-live-summary");
  const hallsJsonEl = document.getElementById("halls-pricing-json");
  const packagesJsonEl = document.getElementById("packages-pricing-json");
  const hallsMap = hallsJsonEl ? JSON.parse(hallsJsonEl.textContent) : {};
  const packagesMap = packagesJsonEl ? JSON.parse(packagesJsonEl.textContent) : {};

  // Helper: Format a local Date object as YYYY-MM-DD
  function formatIsoDate(d) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return yyyy + "-" + mm + "-" + dd;
  }

  // Helper: Parse YYYY-MM-DD safely into a local midnight Date object
  function parseIsoDate(isoStr) {
    if (!isoStr || typeof isoStr !== "string") return null;
    const parts = isoStr.split("-");
    if (parts.length !== 3) return null;
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return null;
    return new Date(year, month, day);
  }

  // Helper: Build all ISO dates between startIso and endIso (inclusive) and check 1-5 day rules
  function evaluateDateRange(startIso, endIso) {
    if (!startIso) {
      return { valid: true, numDays: 1, dates: [], error: "" };
    }
    const effectiveEndIso = endIso || startIso;
    const startObj = parseIsoDate(startIso);
    const endObj = parseIsoDate(effectiveEndIso);
    if (!startObj || !endObj) {
      return { valid: false, numDays: 1, dates: [], error: "Please enter valid Start and End dates." };
    }

    const diffMs = endObj.getTime() - startObj.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      return {
        valid: false,
        numDays: 1,
        dates: [],
        error: "End Date cannot be earlier than Start Date."
      };
    }

    const numDays = diffDays + 1;
    if (numDays > MAX_BOOKING_DAYS) {
      return {
        valid: false,
        numDays: numDays,
        dates: [],
        error: "You can book up to " + MAX_BOOKING_DAYS + " consecutive days at a time (currently " + numDays + " days selected)."
      };
    }

    const dates = [];
    const cursor = new Date(startObj.getTime());
    while (cursor <= endObj) {
      dates.push(formatIsoDate(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    return { valid: true, numDays: numDays, dates: dates, error: "" };
  }

  if (hallSelect && summaryBox) {
    function syncPackageIncludedServices() {
      const selectedPkg = packageSelect ? packagesMap[packageSelect.value] : null;
      const includedIds = new Set(
        selectedPkg ? selectedPkg.included_service_ids.map(String) : []
      );

      serviceBoxes.forEach(function (box) {
        const card = box.closest("[data-service-price]");
        const badge = card ? card.querySelector("[data-included-badge]") : null;
        const isIncluded = includedIds.has(String(box.value));

        if (isIncluded) {
          box.checked = false;
          box.disabled = true;
          if (badge) badge.classList.remove("d-none");
          if (card) card.classList.add("bg-cream");
        } else {
          box.disabled = false;
          if (badge) badge.classList.add("d-none");
          if (card) card.classList.remove("bg-cream");
        }
      });
    }

    function updateBookingEstimate() {
      syncPackageIncludedServices();

      const selectedHall = hallsMap[hallSelect.value];
      const selectedPkg = packageSelect ? packagesMap[packageSelect.value] : null;
      const includedIds = new Set(
        selectedPkg ? selectedPkg.included_service_ids.map(String) : []
      );

      const startIso = dateInput ? dateInput.value : "";
      const endIso = endDateInput ? (endDateInput.value || startIso) : startIso;
      const rangeInfo = evaluateDateRange(startIso, endIso);
      const effectiveDays = rangeInfo.valid ? rangeInfo.numDays : 1;

      // Check whether any date in the selected range is already booked or blocked
      let dateWarningMsg = rangeInfo.error;
      if (!dateWarningMsg && selectedHall && rangeInfo.dates.length) {
        const unavailableSet = new Set(selectedHall.unavailable_dates || []);
        const conflicts = rangeInfo.dates.filter(function (d) {
          return unavailableSet.has(d);
        });
        if (conflicts.length) {
          dateWarningMsg =
            "Unavailable date(s) inside your selected range: " +
            conflicts.join(", ") +
            ". Please choose open consecutive dates.";
        }
      }

      const dateWarningEl = document.getElementById("est-date-warning");
      if (dateWarningEl) {
        if (dateWarningMsg) {
          dateWarningEl.textContent = dateWarningMsg;
          dateWarningEl.classList.remove("d-none");
        } else {
          dateWarningEl.textContent = "";
          dateWarningEl.classList.add("d-none");
        }
      }

      const hallDailyPrice = selectedHall ? Number(selectedHall.price) : 0;
      const hallTotalPrice = hallDailyPrice * effectiveDays;
      const packagePrice = selectedPkg ? Number(selectedPkg.services_total) : 0;
      let optionalExtrasPrice = 0;

      serviceBoxes.forEach(function (box) {
        if (box.checked && !box.disabled && !includedIds.has(String(box.value))) {
          const card = box.closest("[data-service-price]");
          if (card) {
            optionalExtrasPrice += Number(card.dataset.servicePrice || 0);
          }
        }
      });

      const total = hallTotalPrice + packagePrice + optionalExtrasPrice;
      const dayLabel = effectiveDays === 1 ? "1 day" : effectiveDays + " days";

      document.getElementById("est-hall-name").textContent = selectedHall ? selectedHall.name : "Select a hall";
      document.getElementById("est-hall-price").textContent = "BHD " + hallTotalPrice.toFixed(2);
      document.getElementById("est-services-price").textContent = "BHD " + optionalExtrasPrice.toFixed(2);
      document.getElementById("est-total-price").textContent = "BHD " + total.toFixed(2);

      const rateLabelEl = document.getElementById("est-hall-rate-label");
      if (rateLabelEl) {
        if (selectedHall) {
          rateLabelEl.textContent = "Hall Rental (BHD " + hallDailyPrice.toFixed(2) + "/day × " + dayLabel + ")";
        } else {
          rateLabelEl.textContent = "Hall Rental (" + dayLabel + ")";
        }
      }

      const estStartEl = document.getElementById("est-start-date");
      const estEndEl = document.getElementById("est-end-date");
      const estDaysEl = document.getElementById("est-num-days");
      if (estStartEl) estStartEl.textContent = startIso || "Not selected";
      if (estEndEl) estEndEl.textContent = endIso || "Not selected";
      if (estDaysEl) estDaysEl.textContent = startIso ? (rangeInfo.numDays === 1 ? "1 day" : rangeInfo.numDays + " days") : "1 day";

      const pkgRow = document.getElementById("est-package-row");
      const pkgNameEl = document.getElementById("est-package-name");
      const pkgPriceEl = document.getElementById("est-package-price");
      const pkgInfoBox = document.getElementById("package-included-summary");
      const pkgInfoText = document.getElementById("package-included-list");

      if (selectedPkg) {
        if (pkgRow) pkgRow.classList.remove("d-none");
        if (pkgNameEl) pkgNameEl.textContent = selectedPkg.name;
        if (pkgPriceEl) pkgPriceEl.textContent = "BHD " + packagePrice.toFixed(2);
        if (pkgInfoBox && pkgInfoText) {
          pkgInfoText.textContent = selectedPkg.included_service_names.join(", ");
          pkgInfoBox.classList.remove("d-none");
        }
      } else {
        if (pkgRow) pkgRow.classList.add("d-none");
        if (pkgInfoBox) pkgInfoBox.classList.add("d-none");
      }

      const capHint = document.getElementById("est-capacity-warning");
      if (capHint && selectedHall && guestInput) {
        const guests = Number(guestInput.value || 0);
        if (guests > selectedHall.max_capacity) {
          capHint.textContent = "Heads up: Guest count exceeds " + selectedHall.max_capacity + " max capacity.";
          capHint.classList.remove("d-none");
        } else {
          capHint.classList.add("d-none");
        }
      }
    }

    if (packageSelect) {
      packageSelect.addEventListener("change", function () {
        const selectedPkg = packagesMap[packageSelect.value];
        if (selectedPkg && selectedPkg.hall_id) {
          hallSelect.value = String(selectedPkg.hall_id);
          hallSelect.dispatchEvent(new Event("change"));
        }
        updateBookingEstimate();
      });
    }

    hallSelect.addEventListener("change", updateBookingEstimate);
    if (guestInput) guestInput.addEventListener("input", updateBookingEstimate);
    if (dateInput) {
      dateInput.addEventListener("change", function () {
        // Default End Date to Start Date if empty or earlier than Start Date
        if (endDateInput && dateInput.value && (!endDateInput.value || endDateInput.value < dateInput.value)) {
          endDateInput.value = dateInput.value;
        }
        updateBookingEstimate();
      });
    }
    if (endDateInput) {
      endDateInput.addEventListener("change", updateBookingEstimate);
    }
    serviceBoxes.forEach(function (box) {
      box.addEventListener("change", updateBookingEstimate);
    });
    updateBookingEstimate();
  }

  // 2. Simple Interactive Multi-Day Availability Calendar (Hall Detail + Booking Page)
  const calendarWidget = document.getElementById("lama-availability-calendar");
  if (calendarWidget) {
    const monthLabel = document.getElementById("cal-month-label");
    const gridEl = document.getElementById("cal-days-grid");
    const prevBtn = document.getElementById("cal-prev-month");
    const nextBtn = document.getElementById("cal-next-month");
    const selectedReadout = document.getElementById("cal-selected-readout");
    const bookWithDateBtn = document.getElementById("btn-book-selected-hall");
    const singleHallUnavailableEl = document.getElementById("hall-unavailable-json");

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayIso = formatIsoDate(today);

    let viewYear = today.getFullYear();
    let viewMonth = today.getMonth();
    let selectedStartIso = dateInput && dateInput.value ? dateInput.value : "";
    let selectedEndIso = endDateInput && endDateInput.value ? endDateInput.value : selectedStartIso;
    let customCalendarMessage = "";

    if (selectedStartIso) {
      const parts = selectedStartIso.split("-");
      if (parts.length === 3) {
        viewYear = Number(parts[0]);
        viewMonth = Number(parts[1]) - 1;
      }
    }

    function getUnavailableSet() {
      if (hallSelect) {
        const selectedHall = hallsMap[hallSelect.value];
        if (!selectedHall) return null;
        return new Set(selectedHall.unavailable_dates || []);
      }
      if (singleHallUnavailableEl) {
        return new Set(JSON.parse(singleHallUnavailableEl.textContent));
      }
      return null;
    }

    function updateSelectedDisplay() {
      const rangeInfo = evaluateDateRange(selectedStartIso, selectedEndIso || selectedStartIso);

      if (selectedReadout) {
        if (customCalendarMessage) {
          selectedReadout.textContent = customCalendarMessage;
        } else if (selectedStartIso && rangeInfo.valid) {
          if (rangeInfo.numDays === 1) {
            selectedReadout.textContent =
              "Selected: " + selectedStartIso + " (1 day) — click another date within 5 days to extend, or keep 1 day.";
          } else {
            selectedReadout.textContent =
              "Selected: " + selectedStartIso + " to " + (selectedEndIso || selectedStartIso) +
              " (" + rangeInfo.numDays + " consecutive days)";
          }
        } else if (selectedStartIso && rangeInfo.error) {
          selectedReadout.textContent = rangeInfo.error;
        } else {
          selectedReadout.textContent =
            "Click an open date for Start Date, then optionally click an End Date (up to 5 days).";
        }
      }

      if (bookWithDateBtn) {
        const baseHref = bookWithDateBtn.dataset.baseUrl;
        if (selectedStartIso) {
          let targetHref = baseHref + "&date=" + encodeURIComponent(selectedStartIso);
          if (selectedEndIso && selectedEndIso !== selectedStartIso) {
            targetHref += "&end_date=" + encodeURIComponent(selectedEndIso);
          }
          bookWithDateBtn.href = targetHref;
        } else {
          bookWithDateBtn.href = baseHref;
        }
      }
    }

    function renderCalendar() {
      const monthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
      ];
      monthLabel.textContent = monthNames[viewMonth] + " " + viewYear;
      gridEl.innerHTML = "";

      const unavailableSet = getUnavailableSet();
      if (unavailableSet === null) {
        gridEl.innerHTML = '<div class="small text-muted-lama py-2" style="grid-column: span 7;">Select a hall above to view its booked and blocked dates.</div>';
        updateSelectedDisplay();
        return;
      }

      const rangeInfo = evaluateDateRange(selectedStartIso, selectedEndIso || selectedStartIso);
      const selectedRangeDates = new Set(rangeInfo.valid ? rangeInfo.dates : []);

      const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

      for (let i = 0; i < firstDayIndex; i++) {
        const spacer = document.createElement("div");
        gridEl.appendChild(spacer);
      }

      for (let day = 1; day <= daysInMonth; day++) {
        const cellDate = new Date(viewYear, viewMonth, day);
        const iso = formatIsoDate(cellDate);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "lama-cal-day";
        btn.textContent = String(day);

        if (iso < todayIso) {
          btn.classList.add("is-past");
          btn.disabled = true;
          btn.title = "Past date";
        } else if (unavailableSet.has(iso)) {
          btn.classList.add("is-unavailable");
          btn.disabled = true;
          btn.title = "Unavailable (owner hold or already booked)";
        } else {
          if (iso === selectedStartIso || (selectedEndIso && iso === selectedEndIso)) {
            btn.classList.add("is-selected");
          } else if (selectedRangeDates.has(iso)) {
            btn.classList.add("is-in-range");
          }
          btn.title = "Available to book: " + iso;
          btn.addEventListener("click", function () {
            customCalendarMessage = "";
            // If user already picked a single start date and clicks a later date, try to extend range up to 5 days
            if (selectedStartIso && selectedStartIso === selectedEndIso && iso > selectedStartIso) {
              const candidate = evaluateDateRange(selectedStartIso, iso);
              if (!candidate.valid) {
                // More than 5 days apart: start a fresh selection on the clicked date
                selectedStartIso = iso;
                selectedEndIso = iso;
                customCalendarMessage =
                  "Maximum booking length is " + MAX_BOOKING_DAYS + " consecutive days. Start Date reset to " + iso + ".";
              } else {
                const blockedInBetween = candidate.dates.filter(function (d) {
                  return unavailableSet.has(d);
                });
                if (blockedInBetween.length) {
                  selectedStartIso = iso;
                  selectedEndIso = iso;
                  customCalendarMessage =
                    "Cannot include unavailable date(s) (" + blockedInBetween.join(", ") + "). Start Date set to " + iso + ".";
                } else {
                  selectedEndIso = iso;
                }
              }
            } else {
              // Start a fresh 1-day selection on the clicked date
              selectedStartIso = iso;
              selectedEndIso = iso;
            }

            if (dateInput) {
              dateInput.value = selectedStartIso;
            }
            if (endDateInput) {
              endDateInput.value = selectedEndIso;
            }
            if (dateInput) {
              dateInput.dispatchEvent(new Event("change"));
            }
            if (endDateInput) {
              endDateInput.dispatchEvent(new Event("change"));
            }
            renderCalendar();
          });
        }
        gridEl.appendChild(btn);
      }

      updateSelectedDisplay();
    }

    prevBtn.addEventListener("click", function () {
      viewMonth -= 1;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear -= 1;
      }
      renderCalendar();
    });

    nextBtn.addEventListener("click", function () {
      viewMonth += 1;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear += 1;
      }
      renderCalendar();
    });

    if (hallSelect) {
      hallSelect.addEventListener("change", renderCalendar);
    }
    if (dateInput) {
      dateInput.addEventListener("change", function () {
        customCalendarMessage = "";
        selectedStartIso = dateInput.value;
        if (endDateInput && endDateInput.value) {
          selectedEndIso = endDateInput.value;
        } else {
          selectedEndIso = selectedStartIso;
        }
        renderCalendar();
      });
    }
    if (endDateInput) {
      endDateInput.addEventListener("change", function () {
        customCalendarMessage = "";
        selectedEndIso = endDateInput.value || selectedStartIso;
        renderCalendar();
      });
    }

    renderCalendar();
  }

  // 3. Bootstrap Carousel Thumbnail Sync & Full-Size Modal Zoom on Hall Detail Page
  const hallCarousel = document.getElementById("hallPhotoCarousel");
  const modalPhoto = document.getElementById("hall-modal-photo");
  const modalCaption = document.getElementById("hall-modal-caption");
  const thumbBtns = document.querySelectorAll(".lama-gallery-thumb-btn");

  if (hallCarousel) {
    hallCarousel.addEventListener("slid.bs.carousel", function (event) {
      const activeIdx = event.to;
      thumbBtns.forEach(function (btn, idx) {
        btn.classList.toggle("is-active", idx === activeIdx);
      });
    });
  }

  document.querySelectorAll("[data-modal-photo]").forEach(function (el) {
    el.addEventListener("click", function () {
      if (modalPhoto) {
        modalPhoto.src = el.dataset.modalPhoto;
        modalPhoto.alt = el.dataset.modalCaption || "";
      }
      if (modalCaption) {
        modalCaption.textContent = el.dataset.modalCaption || "";
      }
    });
  });

  // 4. Hall Owner Multi-Image Upload Preview
  document.querySelectorAll("input[data-image-preview]").forEach(function (input) {
    const previewContainer = document.getElementById(input.dataset.imagePreview);
    if (!previewContainer) return;

    input.addEventListener("change", function () {
      previewContainer.innerHTML = "";
      const files = Array.from(input.files || []);
      if (!files.length) return;

      files.slice(0, 8).forEach(function (file) {
        const item = document.createElement("div");
        item.className = "lama-upload-preview-item";

        const img = document.createElement("img");
        img.className = "lama-upload-preview-thumb";
        img.alt = file.name;
        const objUrl = URL.createObjectURL(file);
        img.src = objUrl;
        img.onload = function () {
          URL.revokeObjectURL(objUrl);
        };

        const label = document.createElement("div");
        label.className = "text-muted-lama text-truncate";
        label.style.fontSize = "0.7rem";
        label.textContent = file.name;

        item.appendChild(img);
        item.appendChild(label);
        previewContainer.appendChild(item);
      });
    });
  });

  // 5. Signup Role Toggle (Show owner business fields only for Hall Owners)
  const roleRadios = document.querySelectorAll('input[name="role"]');
  const ownerFieldsBox = document.getElementById("owner-extra-fields");
  if (roleRadios.length && ownerFieldsBox) {
    function toggleOwnerFields() {
      const selected = document.querySelector('input[name="role"]:checked');
      if (selected && selected.value === "owner") {
        ownerFieldsBox.classList.remove("d-none");
      } else {
        ownerFieldsBox.classList.add("d-none");
      }
    }
    roleRadios.forEach(function (radio) {
      radio.addEventListener("change", toggleOwnerFields);
    });
    toggleOwnerFields();
  }

  // 6. Signup Live Password Checklist
  const pwInput = document.getElementById("id_signup_password");
  if (pwInput) {
    const ruleLen = document.getElementById("pw-rule-len");
    const ruleUpper = document.getElementById("pw-rule-upper");
    const ruleNum = document.getElementById("pw-rule-num");

    pwInput.addEventListener("input", function () {
      const val = pwInput.value;
      updateRule(ruleLen, val.length >= 8);
      updateRule(ruleUpper, /[A-Z]/.test(val));
      updateRule(ruleNum, /[0-9]/.test(val));
    });
  }

  function updateRule(el, passed) {
    if (!el) return;
    el.classList.toggle("pw-rule-pass", passed);
    el.classList.toggle("pw-rule-pending", !passed);
  }

  // 7. Show/Hide Password Toggle Button
  document.querySelectorAll("[data-toggle-password]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const target = document.getElementById(btn.dataset.togglePassword);
      if (!target) return;
      target.type = target.type === "password" ? "text" : "password";
      btn.textContent = target.type === "password" ? "Show" : "Hide";
    });
  });

  // 8. Print Confirmation / Receipt Action
  const printBtn = document.getElementById("btn-print-receipt");
  if (printBtn) {
    printBtn.addEventListener("click", function () {
      window.print();
    });
  }

  // 9. Live Visual Booking Progress Indicator (Steps 1-4 on book.html)
  const bookingStepper = document.getElementById("lama-booking-stepper");
  if (bookingStepper && hallSelect && dateInput) {
    const stepItems = bookingStepper.querySelectorAll(".lama-step");
    const nameInput = document.getElementById("id_customer_name");
    const emailInput = document.getElementById("id_customer_email");
    const phoneInput = document.getElementById("id_customer_phone");
    const guestsField = document.getElementById("id_guests");
    let interactedWithExtras = false;
    let interactedWithDetails = false;

    function updateBookingStepper() {
      const hasHall = Boolean(hallSelect.value);
      const hasDate = Boolean(dateInput.value);
      const hasPackageOrService = Boolean(
        (packageSelect && packageSelect.value) ||
        Array.from(serviceBoxes).some(function (box) { return box.checked; })
      );
      const hasDetails = Boolean(
        nameInput && nameInput.value.trim() &&
        emailInput && emailInput.value.trim() &&
        phoneInput && phoneInput.value.trim() &&
        guestsField && guestsField.value.trim()
      );

      // Determine which step (1-4) is currently active on the booking page
      let activeStep = 1;
      if (hasHall && !hasDate) {
        activeStep = 2;
      } else if (hasHall && hasDate && !(interactedWithDetails || hasPackageOrService || interactedWithExtras)) {
        activeStep = 3;
      } else if (hasHall && hasDate) {
        activeStep = 4;
      }

      stepItems.forEach(function (item) {
        const stepNum = Number(item.dataset.step);
        const circle = item.querySelector(".lama-step-circle");
        item.classList.remove("is-completed", "is-active");

        const isCompleted =
          stepNum < activeStep ||
          (stepNum === 4 && hasHall && hasDate && hasDetails && interactedWithDetails);

        if (stepNum === activeStep) {
          item.classList.add("is-active");
          if (circle) circle.textContent = String(stepNum);
        } else if (isCompleted && stepNum <= 4) {
          item.classList.add("is-completed");
          if (circle) {
            circle.innerHTML = '<i class="fa-solid fa-check"></i>';
          }
        } else {
          if (circle) circle.textContent = String(stepNum);
        }
      });
    }

    hallSelect.addEventListener("change", updateBookingStepper);
    dateInput.addEventListener("change", updateBookingStepper);
    if (packageSelect) {
      packageSelect.addEventListener("change", function () {
        interactedWithExtras = true;
        updateBookingStepper();
      });
    }
    serviceBoxes.forEach(function (box) {
      box.addEventListener("change", function () {
        interactedWithExtras = true;
        updateBookingStepper();
      });
    });
    [nameInput, emailInput, phoneInput, guestsField].forEach(function (field) {
      if (!field) return;
      field.addEventListener("focus", function () {
        interactedWithDetails = true;
        updateBookingStepper();
      });
      field.addEventListener("input", updateBookingStepper);
    });

    updateBookingStepper();
  }

  // 10. Reusable Bootstrap 5 Confirmation Modal for Important & Destructive Actions
  const confirmModalEl = document.getElementById("lamaConfirmModal");
  if (confirmModalEl && typeof window.bootstrap !== "undefined") {
    const confirmModal = new window.bootstrap.Modal(confirmModalEl);
    const titleEl = document.getElementById("lamaConfirmTitle");
    const messageEl = document.getElementById("lamaConfirmMessage");
    const warningEl = document.getElementById("lamaConfirmWarning");
    const proceedBtn = document.getElementById("lamaConfirmProceedBtn");
    const cancelBtn = document.getElementById("lamaConfirmCancelBtn");
    let pendingForm = null;

    document.querySelectorAll("form[data-confirm-form]").forEach(function (form) {
      form.addEventListener("submit", function (event) {
        if (form.dataset.confirmed === "true") {
          form.dataset.confirmed = "false";
          return;
        }
        event.preventDefault();
        pendingForm = form;

        if (titleEl) {
          titleEl.textContent = form.dataset.confirmTitle || "Confirm Action";
        }
        if (messageEl) {
          messageEl.textContent = form.dataset.confirmMessage || "Are you sure you want to continue?";
        }
        if (warningEl) {
          const warnText = form.dataset.confirmWarning || "";
          if (warnText) {
            warningEl.textContent = warnText;
            warningEl.classList.remove("d-none");
          } else {
            warningEl.textContent = "";
            warningEl.classList.add("d-none");
          }
        }
        if (proceedBtn) {
          proceedBtn.textContent = form.dataset.confirmBtn || "Confirm";
        }
        if (cancelBtn) {
          cancelBtn.textContent = form.dataset.confirmCancel || "Go Back";
        }
        confirmModal.show();
      });
    });

    if (proceedBtn) {
      proceedBtn.addEventListener("click", function () {
        if (!pendingForm) return;
        const formToSubmit = pendingForm;
        pendingForm = null;
        formToSubmit.dataset.confirmed = "true";
        confirmModal.hide();
        formToSubmit.submit();
      });
    }
  }

  // 13. Brief Client-Side Notice When Downloading a Receipt File
  const liveNoticeEl = document.getElementById("lama-live-notice");
  if (liveNoticeEl) {
    document.querySelectorAll("[data-download-feedback]").forEach(function (link) {
      link.addEventListener("click", function () {
        const msg = link.dataset.downloadFeedback || "Your receipt download has started.";
        liveNoticeEl.innerHTML = "";

        const alertDiv = document.createElement("div");
        alertDiv.className = "alert lama-alert lama-alert-success alert-dismissible fade show d-flex align-items-start gap-2 mb-2";
        alertDiv.setAttribute("role", "alert");

        const iconSpan = document.createElement("span");
        iconSpan.className = "lama-alert-icon";
        iconSpan.innerHTML = '<i class="fa-solid fa-file-arrow-down"></i>';

        const textDiv = document.createElement("div");
        textDiv.className = "small flex-grow-1";
        textDiv.textContent = msg;

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "btn-close";
        closeBtn.setAttribute("data-bs-dismiss", "alert");
        closeBtn.setAttribute("aria-label", "Close");

        alertDiv.appendChild(iconSpan);
        alertDiv.appendChild(textDiv);
        alertDiv.appendChild(closeBtn);
        liveNoticeEl.appendChild(alertDiv);
        liveNoticeEl.classList.remove("d-none");
      });
    });
  }

  // 14. Subtle Scroll-Reveal for Editorial Sections (respects reduced motion)
  const revealEls = document.querySelectorAll(".lama-reveal");
  if (revealEls.length) {
    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || typeof window.IntersectionObserver === "undefined") {
      revealEls.forEach(function (el) {
        el.classList.add("is-visible");
      });
    } else {
      const observer = new window.IntersectionObserver(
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
      revealEls.forEach(function (el) {
        observer.observe(el);
      });
    }
  }

  // 15. Subtle Loading Label on Primary Submit Buttons (opt-in via data-loading-text on form or button)
  document.querySelectorAll("form").forEach(function (form) {
    if (form.hasAttribute("data-confirm-form")) return;
    form.addEventListener("submit", function () {
      const btn =
        form.querySelector("button[type='submit'][data-loading-text]") ||
        (form.dataset.loadingText ? form.querySelector("button[type='submit']") : null);
      if (!btn || btn.disabled) return;
      const loadingLabel = btn.dataset.loadingText || form.dataset.loadingText;
      if (!loadingLabel) return;
      btn.disabled = true;
      btn.textContent = loadingLabel;
    });
  });

  // 16. Live Booking Summary Helper for create_booking.html (Works with Django BookingForm)
  const createSummary = document.getElementById("lama-create-booking-summary");
  if (createSummary) {
    const dailyRate = Number(createSummary.dataset.dailyPrice || 0);
    const daysField = document.getElementById("id_num_days");
    const eventDateField = document.getElementById("id_event_date");
    const eventTypeField = document.getElementById("id_event_type");
    const pkgField = document.getElementById("id_event_package");
    const extrasContainer = document.getElementById("id_additional_services");

    const outDays = document.getElementById("cb-summary-days");
    const outDate = document.getElementById("cb-summary-date");
    const outType = document.getElementById("cb-summary-type");
    const outPkg = document.getElementById("cb-summary-package");
    const outExtrasCount = document.getElementById("cb-summary-extras");
    const outHallTotal = document.getElementById("cb-summary-hall-total");

    function refreshCreateBookingSummary() {
      const rawDays = daysField ? Number(daysField.value || 1) : 1;
      const days = Math.min(5, Math.max(1, Number.isNaN(rawDays) ? 1 : rawDays));
      const hallSubtotal = dailyRate * days;

      if (outDays) outDays.textContent = days === 1 ? "1 day" : days + " days";
      if (outDate) outDate.textContent = eventDateField && eventDateField.value ? eventDateField.value : "Not selected";
      if (outType) outType.textContent = eventTypeField && eventTypeField.value ? eventTypeField.value : "—";
      if (outPkg && pkgField) {
        const selectedOption = pkgField.options[pkgField.selectedIndex];
        outPkg.textContent = pkgField.value && selectedOption ? selectedOption.textContent.trim() : "No package";
      }
      if (outExtrasCount && extrasContainer) {
        const checkedCount = extrasContainer.querySelectorAll('input[type="checkbox"]:checked').length;
        outExtrasCount.textContent = checkedCount === 0 ? "None selected" : checkedCount + " selected";
      }
      if (outHallTotal) {
        outHallTotal.textContent = hallSubtotal.toFixed(2) + " BHD";
      }
    }

    [daysField, eventDateField, eventTypeField, pkgField].forEach(function (el) {
      if (!el) return;
      el.addEventListener("input", refreshCreateBookingSummary);
      el.addEventListener("change", refreshCreateBookingSummary);
    });
    if (extrasContainer) {
      extrasContainer.addEventListener("change", refreshCreateBookingSummary);
    }
    refreshCreateBookingSummary();
  }

  // 17. Auto-wire Image Upload Preview on Hall Gallery Form
  const galleryFileInput = document.querySelector("#lama-gallery-upload-form input[type='file']");
  const galleryPreviewBox = document.getElementById("lama-gallery-preview");
  if (galleryFileInput && galleryPreviewBox) {
    galleryFileInput.addEventListener("change", function () {
      galleryPreviewBox.innerHTML = "";
      const file = galleryFileInput.files && galleryFileInput.files[0];
      if (!file) {
        galleryPreviewBox.classList.add("d-none");
        return;
      }
      const img = document.createElement("img");
      img.className = "rounded-3 border";
      img.style.maxHeight = "160px";
      img.style.objectFit = "cover";
      img.alt = file.name;
      const objUrl = URL.createObjectURL(file);
      img.src = objUrl;
      img.onload = function () {
        URL.revokeObjectURL(objUrl);
      };
      const caption = document.createElement("div");
      caption.className = "small text-muted-lama mt-1";
      caption.textContent = "Selected: " + file.name;
      galleryPreviewBox.appendChild(img);
      galleryPreviewBox.appendChild(caption);
      galleryPreviewBox.classList.remove("d-none");
    });
  }
});

});
