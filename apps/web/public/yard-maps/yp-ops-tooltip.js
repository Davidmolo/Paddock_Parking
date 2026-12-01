/** Inventory ops hover — fed by yp:statuses meta from YardSitePlanEmbed */
(function () {
  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/"/g, "&quot;");
  }

  function row(label, value) {
    if (value == null || value === "") return "";
    return (
      '<div class="t-row"><span>' +
      esc(label) +
      "</span><b>" +
      esc(value) +
      "</b></div>"
    );
  }

  window.ypOpsShowTip = function (tip, e, unitId, meta, dotColor) {
    var html =
      '<div class="t-name"><span class="d" style="background:' +
      esc(dotColor) +
      '"></span>' +
      esc(unitId) +
      "</div>";
    html += row("Status", meta.statusLabel || "—");
    if (meta.size) html += row("Size", meta.size);
    if (meta.rate != null)
      html += row("Rate", "$" + Number(meta.rate).toLocaleString() + "/mo");
    if (meta.tenant) html += row("Tenant", meta.tenant);
    if (meta.phone) html += row("Phone", meta.phone);
    if (meta.leaseStart) html += row("Since", meta.leaseStart);
    if (meta.leaseEnd) html += row("Until", meta.leaseEnd);
    if (meta.availableOn) html += row("Available on", meta.availableOn);
    if (meta.vacantSince) {
      var vac =
        meta.vacantDays != null
          ? "Vacant " + meta.vacantDays + "d · since " + meta.vacantSince
          : "Vacant since " + meta.vacantSince;
      html += row("Vacant", vac);
    } else if (meta.lastTenant) {
      html += row("Last tenant", meta.lastTenant);
    }
    html +=
      '<div class="t-cta">' +
      esc(meta.detail || "Click to edit status, rate, or tenant") +
      "</div>";
    tip.innerHTML = html;
    tip.classList.add("show");
    var x = e.clientX + 14;
    var y = e.clientY + 14;
    if (x + 240 > innerWidth) x = e.clientX - 240;
    if (y + 200 > innerHeight) y = e.clientY - 200;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  };
})();