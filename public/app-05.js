"use strict";
    function appendHistoryNotes(history){const items=el("historyPayments").querySelectorAll(".recent-item");items.forEach((item,index)=>{const detail=item.querySelector("div");if(!detail)return;const note=document.createElement("span");note.className="history-note";note.textContent=`Catatan: ${String(history[index]?.note||"").trim()||"-"}`;detail.append(note);});}
    function installmentPeriodHeader(periodCount) {
      return `<tr>
        <th rowspan="2">No.</th>
        <th rowspan="2">Nama / No. Rumah</th>
        <th rowspan="2" class="matrix-summary">Total Biaya Awal</th>
        <th rowspan="2" class="matrix-summary">Biaya Pokok Disesuaikan</th>
        <th rowspan="2" class="matrix-summary">Biaya Tambahan Area Kosong</th>
        <th rowspan="2" class="matrix-summary">Total Biaya Disesuaikan</th>
        <th rowspan="2" class="matrix-summary">Total Sudah Mengangsur</th>
        <th rowspan="2" class="matrix-summary">Sisa Angsuran</th>
        <th rowspan="2" class="matrix-summary">Dana Lebih</th>
        <th colspan="${periodCount}">ANGSURAN KE-</th>
      </tr>`;
    }

    function installmentPeriodCell(row, period, allocations) {
      const plan = row.plans.get(period);
      if (!plan) return '<td class="installment-na">&mdash;</td>';
      const paid = Number(allocations.get(plan.id)?.allocated || 0);
      if (paid > 0) return `<td class="installment-paid money">${angka(paid)}</td>`;
      if (period === row.lastPeriod && row.partialCredit > 0) {
        return `<td class="installment-excess money" title="Pembayaran sebagian pada angsuran terakhir">${angka(row.partialCredit)}</td>`;
      }
      return "<td></td>";
    }

    function renderInstallmentPrintPages(rows, allocations, maxPeriods) {
      const pageSize = 7;
      const pageCount = Math.ceil(maxPeriods / pageSize);
      const updated = new Date().toLocaleString("id-ID");
      const colgroup = '<col style="width:3%"><col style="width:13%">' + '<col style="width:8%">'.repeat(7) +
        '<col style="width:4%">'.repeat(pageSize);

      el("installmentMatrixPrintPages").innerHTML = Array.from({length: pageCount}, (_, pageIndex) => {
        const start = pageIndex * pageSize + 1;
        const end = Math.min(maxPeriods, start + pageSize - 1);
        const periods = Array.from({length: pageSize}, (_, index) => start + index);
        const body = rows.map((row, index) => {
          const {member, initialCost, baseCost, vacantAreaCost, obligation, totalPaid, remaining, overpayment} = row;
          const cells = periods.map(period => period <= maxPeriods
            ? installmentPeriodCell(row, period, allocations)
            : "<td></td>").join("");
          return `<tr>
            <td>${index + 1}</td>
            <td><strong>${esc(member.nama)}</strong><br>No. ${esc(member.noRumah)}</td>
            <td class="money">${angka(initialCost)}</td>
            <td class="money">${baseCost == null ? "&mdash;" : angka(baseCost)}</td>
            <td class="money">${vacantAreaCost == null ? "&mdash;" : angka(vacantAreaCost)}</td>
            <td class="money">${angka(obligation)}</td>
            <td class="money"><strong>${angka(totalPaid)}</strong></td>
            <td class="money">${angka(remaining)}</td>
            <td class="money">${angka(overpayment)}</td>
            ${cells}
          </tr>`;
        }).join("");
        return `<section class="matrix-print-page">
          <div class="matrix-print-header">
            <div>
              <h4>Laporan Angsuran Anggota — Periode ${start}–${end}</h4>
              <p>RT 01 / RW 14 Cendrawasih · Wilayah Atas · Diperbarui ${esc(updated)}</p>
              <p>Sel periode kuning menunjukkan pembayaran sebagian pada angsuran terakhir.</p>
            </div>
            <p>Halaman ${pageIndex + 1} dari ${pageCount}</p>
          </div>
          <table class="matrix-print-table">
            <colgroup>${colgroup}</colgroup>
            <thead>${installmentPeriodHeader(pageSize)}<tr>${periods.map(period => `<th>${period <= maxPeriods ? period : ""}</th>`).join("")}</tr></thead>
            <tbody>${body || `<tr><td colspan="${pageSize + 9}">Belum ada anggota aktif.</td></tr>`}</tbody>
          </table>
        </section>`;
      }).join("");
    }

    function installmentReportData() {
      const {members, allocations, plansByMember, maxPeriods} = installmentMatrixData();
      let paidCount = 0;
      let excessTotal = 0;
      const rows = members.map(member => {
        const initialCost = initialMemberCost(member);
        const baseCost = member.costAdjustment?.baseCost ?? null;
        const vacantAreaCost = member.costAdjustment?.vacantAreaCost ?? null;
        const obligation = scheduledObligation(member);
        const totalPaid = paidFor(member.id);
        const remaining = Math.max(0, obligation - totalPaid);
        const overpayment = Math.max(0, totalPaid - obligation);
        const profile = allocationProfile(member.id, totalPaid);
        const plans = plansByMember.get(member.id) || new Map();
        const lastPeriod = Number(profile.plans.at(-1)?.sequence || 0);
        const partialCredit = partialInstallmentCredit(totalPaid, obligation, profile.tailCredit);
        excessTotal += overpayment;
        for (const plan of plans.values()) {
          if (Number(allocations.get(plan.id)?.allocated || 0) > 0) paidCount++;
        }
        return {member, initialCost, baseCost, vacantAreaCost, obligation, totalPaid, remaining, overpayment, plans, lastPeriod, partialCredit};
      });
      const periodCount = Math.max(maxPeriods, ...rows.map(row => row.lastPeriod));
      return {rows, periodCount, allocations, paidCount, excessTotal};
    }

    function renderInstallmentMatrix() {
      const {rows, periodCount, allocations, paidCount, excessTotal} = installmentReportData();
      const periods = Array.from({length: periodCount}, (_, index) => index + 1);
      el("installmentMatrixHead").innerHTML = installmentPeriodHeader(periodCount) +
        `<tr>${periods.map(period => `<th>${period}</th>`).join("")}</tr>`;
      el("installmentMatrixRows").innerHTML = rows.map((row, index) => {
        const {member, initialCost, baseCost, vacantAreaCost, obligation, totalPaid, remaining, overpayment} = row;
        const cells = periods.map(period => installmentPeriodCell(row, period, allocations)).join("");
        return `<tr>
          <td>${index + 1}</td>
          <td><strong>${esc(member.nama)}</strong><br><small>No. Rumah ${esc(member.noRumah)}</small></td>
          <td class="matrix-summary money">${rupiah(initialCost)}</td>
          <td class="matrix-summary money">${baseCost == null ? "&mdash;" : rupiah(baseCost)}</td>
          <td class="matrix-summary money">${vacantAreaCost == null ? "&mdash;" : rupiah(vacantAreaCost)}</td>
          <td class="matrix-summary money">${rupiah(obligation)}</td>
          <td class="matrix-summary money"><strong>${rupiah(totalPaid)}</strong></td>
          <td class="matrix-summary money">${rupiah(remaining)}</td>
          <td class="matrix-summary money">${rupiah(overpayment)}</td>
          ${cells}
        </tr>`;
      }).join("") || `<tr><td class="empty" colspan="${periodCount + 9}">Belum ada anggota aktif.</td></tr>`;
      el("installmentMatrixMemberCount").textContent = `${rows.length} anggota`;
      el("installmentMatrixPaidCount").textContent = `${paidCount} periode lunas`;
      el("installmentMatrixExcessTotal").textContent = `Dana lebih ${rupiah(excessTotal)}`;
      el("installmentMatrixPrintDate").textContent = new Date().toLocaleString("id-ID");
      renderInstallmentPrintPages(rows, allocations, periodCount);
    }
    function renderMembers(){
      const q=el("memberSearch").value.trim().toLowerCase(),filter=el("memberStatus").value,reminderKeys=new Set();const rows=state.members.filter(m=>[m.id,m.nama,m.noRumah,m.noHp].join(" ").toLowerCase().includes(q)&&(!filter||statusFor(m)===filter));
      el("memberRows").innerHTML=rows.length?rows.map(m=>{const paid=paidFor(m.id),remaining=Math.max(0,scheduledObligation(m)-paid),status=statusFor(m),group=reminderMembers(m),groupCount=group.length,key=reminderGroupKey(m),showReminder=groupCount===1||!reminderKeys.has(key);if(groupCount>1)reminderKeys.add(key);const reminderAction=showReminder?`<button class="btn small primary" data-action="payment-reminder" data-id="${esc(m.id)}">Kirim Pengingat${groupCount>1?` (${groupCount} Rumah)`:""}</button>`:`<span class="badge">Digabung Rumah ${esc(joinIndonesian(group.map(item=>item.noRumah)))}</span>`;return `<tr><td><strong>${esc(m.nama)}</strong><br><small>${esc(m.id)}${m.aktif==="Tidak"?" &middot; Tidak aktif":""}</small></td><td>${esc(m.noRumah)}</td><td class="hide-mobile">${esc(m.noHp)}</td><td class="money">${rupiah(initialMemberCost(m))}</td><td class="money"><strong>${rupiah(scheduledObligation(m))}</strong></td><td class="money">${rupiah(m.nominalAngsuran)}</td><td>${esc(installmentTermLabel(m))}<br><small>${esc(m.planType||defaultPlanType(m))}</small></td><td class="money">${rupiah(paid)}</td><td class="money">${rupiah(remaining)}</td><td><span class="status ${statusClass(status)}">${status}</span></td><td>${reminderAction}</td><td><div class="actions"><button class="btn small" data-action="edit-member" data-id="${esc(m.id)}">Ubah</button><button class="btn small danger" data-action="delete-member" data-id="${esc(m.id)}">Hapus</button></div></td></tr>`}).join(""):"<tr><td class='empty' colspan='12'>Tidak ada anggota yang cocok.</td></tr>";
    }
    function renderPlans(){
      const q=el("planSearch").value.trim().toLowerCase(),memberFilter=el("planMemberFilter").value,typeFilter=el("planTypeFilter").value,allocations=planAllocations();const plans=[...state.plans].sort((a,b)=>String(a.memberId).localeCompare(String(b.memberId))||Number(a.sequence)-Number(b.sequence)).filter(plan=>{const m=state.members.find(x=>x.id===plan.memberId);return (!memberFilter||plan.memberId===memberFilter)&&(!typeFilter||plan.type===typeFilter)&&[plan.id,plan.memberId,m?.nama,m?.noRumah].join(" ").toLowerCase().includes(q)});
      el("planRows").innerHTML=plans.length?plans.map(plan=>{const m=state.members.find(x=>x.id===plan.memberId),a=allocations.get(plan.id)||{planned:Number(plan.amount||0),dpReduction:0,allocated:0,remaining:Number(plan.amount||0),status:"Belum Dibayar"},adjustment=a.dpReduction>0?`<br><small>Pembayaran sebagian mengurangi ${rupiah(a.dpReduction)} dari nominal awal ${rupiah(plan.amount)}</small>`:"",statusClassName=a.status==="Disesuaikan Lebih Bayar"?"partial":statusClass(a.status==="Belum Dibayar"?"Belum Bayar":a.status);return `<tr><td><strong>${esc(m?.nama||plan.memberId)}</strong><br><small>Rumah ${esc(m?.noRumah||"-")} &middot; ${esc(plan.id)}</small></td><td><span class="status ${plan.type==="Custom"?"partial":plan.type==="Bayar Penuh"?"paid":""}">${esc(plan.type)}</span></td><td>${esc(plan.sequence)}</td><td>${esc(monthLabel(plan.dueMonth))}</td><td>${esc(plan.dueLabel)}</td><td class="money"><strong>${rupiah(a.planned)}</strong>${adjustment}</td><td class="money">${rupiah(a.allocated)}</td><td class="money">${rupiah(a.remaining)}</td><td><span class="status ${statusClassName}">${a.status==="Disesuaikan Lebih Bayar"?"Tertutup pembayaran sebagian":a.status}</span></td><td><div class="actions"><button class="btn small" data-action="edit-plan" data-id="${esc(plan.id)}">Ubah</button><button class="btn small danger" data-action="delete-plan" data-id="${esc(plan.id)}">Hapus</button></div></td></tr>`}).join(""):"<tr><td class='empty' colspan='10'>Tidak ada rencana yang cocok.</td></tr>";
      const selected = state.members.find(member => member.id === memberFilter);
      const controlMembers = selected ? [selected] : state.members.filter(member => member.aktif !== "Tidak");
      const memberIds = new Set(controlMembers.map(member => member.id));
      const {initialCost, adjustedCost} = billingTotals(controlMembers);
      const planned = state.plans.filter(plan => memberIds.has(plan.memberId))
        .reduce((sum, plan) => sum + Number(plan.amount || 0), 0);
      const partial = controlMembers.reduce((sum, member) => sum + partialInstallmentCredit(
        paidFor(member.id), scheduledObligation(member), downPaymentFor(member.id)
      ), 0);
      const difference = adjustedCost - planned;
      el("planControlNote").textContent = `Kontrol ${selected?.nama || "anggota aktif"}. Total Kewajiban Awal ${rupiah(initialCost)}. Total Biaya Disesuaikan ${rupiah(adjustedCost)}. Total rencana ${rupiah(planned)}, selisih ${rupiah(difference)}${difference === 0 ? " (sesuai)" : " (perlu koreksi)"}. Pembayaran sebagian yang mengurangi cicilan terakhir ${rupiah(partial)}.`;
    }
