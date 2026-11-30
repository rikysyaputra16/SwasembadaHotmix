"use strict";
    function renderPayments(){
      const q=el("paymentSearch").value.trim().toLowerCase();const rows=[...state.payments].sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.timestamp).localeCompare(String(a.timestamp))).filter(p=>{const m=state.members.find(x=>x.id===p.memberId);return [p.id,m?.nama,m?.noRumah,p.receiver,p.method,p.category].join(" ").toLowerCase().includes(q)});
      el("paymentRows").innerHTML=rows.length?rows.map(p=>{const m=state.members.find(x=>x.id===p.memberId),category=isCustomPayment(p)?"Custom Pembayaran":"Cicilan",proofTitle=p.proofPath||p.proofName||"";return `<tr><td>${esc(p.date)}</td><td><strong>${esc(m?.nama||"Anggota dihapus")}</strong><br><small>Rumah ${esc(m?.noRumah||"-")}</small></td><td>${esc(p.id)}</td><td><span class="status ${category==="Custom Pembayaran"?"partial":"paid"}">${esc(category)}</span></td><td>${p.period?esc(p.period):"<span class='badge'>Belum penuh</span>"}</td><td class="money"><strong>${rupiah(p.amount)}</strong></td><td>${esc(p.method)}</td><td class="hide-mobile">${esc(p.receiver)}</td><td>${p.proofName?`<button class="btn small" data-action="view-proof" data-id="${esc(p.id)}" title="${esc(proofTitle)}">Lihat Bukti</button>`:"<span class='badge'>Belum ada</span>"}</td><td><button class="btn small primary" data-action="receipt" data-id="${esc(p.id)}">Kirim Kwitansi</button></td><td><div class="actions"><button class="btn small" data-action="edit-payment" data-id="${esc(p.id)}">Ubah</button><button class="btn small danger" data-action="delete-payment" data-id="${esc(p.id)}">Hapus</button></div></td></tr>`}).join(""):"<tr><td class='empty' colspan='11'>Belum ada transaksi pembayaran.</td></tr>";
    }
    function refreshPaymentMembers(selected=""){const active=state.members.filter(m=>m.aktif!=="Tidak"||m.id===selected);el("paymentMember").innerHTML='<option value="">Pilih anggota</option>'+active.map(m=>`<option value="${esc(m.id)}" ${m.id===selected?"selected":""}>Rumah ${esc(m.noRumah)} - ${esc(m.nama)}</option>`).join("");updateBalanceNote();}
    function refreshPlanMembers(selected=""){const active=state.members.filter(m=>m.aktif!=="Tidak"),options=active.map(m=>`<option value="${esc(m.id)}" ${m.id===selected?"selected":""}>Rumah ${esc(m.noRumah)} - ${esc(m.nama)}</option>`).join("");const currentFilter=el("planMemberFilter").value;el("planMember").innerHTML='<option value="">Pilih anggota</option>'+options;el("planMemberFilter").innerHTML='<option value="">Semua anggota</option>'+active.map(m=>`<option value="${esc(m.id)}">Rumah ${esc(m.noRumah)} - ${esc(m.nama)}</option>`).join("");if(active.some(m=>m.id===currentFilter))el("planMemberFilter").value=currentFilter;updatePlanBalanceNote();}
    function updateBalanceNote() {
      const id = el("paymentMember").value;
      const editId = el("paymentEditId").value;
      const member = state.members.find(item => item.id === id);
      const note = el("paymentBalanceNote");
      el("paymentPeriodGroup").hidden = false;
      if (!member) {
        el("paymentPeriod").value = "";
        note.textContent = "Pilih anggota untuk melihat biaya disesuaikan dan sisa tagihan.";
        return;
      }

      const amount = Number(el("paymentAmount").value || 0);
      const adjustedCost = scheduledObligation(member);
      const paidBefore = paymentTotalFor(id, editId);
      const remaining = Math.max(0, adjustedCost - paidBefore);
      const limit = paymentAmountLimit(member, editId);
      const period = paymentPeriodPreview(id, amount, editId);
      const amounts = `Total Biaya Disesuaikan ${rupiah(adjustedCost)}. Total Kewajiban Awal (Biaya Awal) ${rupiah(initialMemberCost(member))}.`;
      el("paymentPeriod").value = period;

      if (amount > limit) {
        note.textContent = `${amounts} Sisa tagihan ${rupiah(remaining)}. Maksimal pembayaran ${rupiah(limit)}.`;
        return;
      }
      if (amount > 0) {
        const remainingAfter = Math.max(0, remaining - amount);
        const paidAfter = paidBefore + amount;
        const credit = partialInstallmentCredit(paidAfter, adjustedCost, allocationProfile(id, paidAfter).tailCredit);
        const periods = period ? ` Periode ${period} lunas.` : "";
        const creditNote = credit > 0 ? ` Pembayaran sebagian ${rupiah(credit)} mengurangi cicilan terakhir.` : "";
        note.textContent = `${amounts}${periods}${creditNote} Sisa tagihan setelah transaksi ${rupiah(remainingAfter)}.`;
        return;
      }
      note.textContent = `${amounts} Sisa tagihan ${rupiah(remaining)}.`;
    }
    function updatePlanBalanceNote() {
      const memberId = el("planMember").value;
      const editId = el("planEditId").value;
      const member = state.members.find(item => item.id === memberId);
      const note = el("planBalanceNote");
      if (!member) {
        note.textContent = "Pilih anggota untuk melihat kontrol rencana.";
        return;
      }
      const adjustedCost = scheduledObligation(member);
      const planned = state.plans.filter(plan => plan.memberId === memberId && plan.id !== editId)
        .reduce((sum, plan) => sum + Number(plan.amount || 0), 0);
      note.textContent = `Total Biaya Disesuaikan ${rupiah(adjustedCost)}. Total Kewajiban Awal (Biaya Awal) ${rupiah(initialMemberCost(member))}. Sudah direncanakan di luar baris ini ${rupiah(planned)}. Nominal yang masih dapat direncanakan ${rupiah(Math.max(0, adjustedCost - planned))}.`;
    }

    function openMember(id=""){
      el("memberForm").reset();el("memberEditId").value=id;el("memberActive").value="Ya";el("memberPlanType").value="Tetap";el("memberDue").value="10";const m=state.members.find(x=>x.id===id);el("memberDialogTitle").textContent=m?"Ubah Anggota":"Tambah Anggota";if(m){el("memberName").value=m.nama;el("memberHouse").value=m.noRumah;el("memberPhone").value=m.noHp;el("memberTarget").value=initialMemberCost(m);el("memberInstallment").value=m.nominalAngsuran;el("memberTerm").value=m.lamaAngsuran;el("memberPlanType").value=m.planType||defaultPlanType(m);el("memberDue").value=installmentDate(m);el("memberNote").value=m.catatan;el("memberActive").value=m.aktif||"Ya";}el("memberTarget").disabled=Boolean(m?.costAdjustment);el("memberAdjustedCostGroup").hidden=!m?.costAdjustment;el("memberAdjustedCost").textContent=m?rupiah(scheduledObligation(m)):"";el("memberDialog").showModal();
    }
    function openPlan(id=""){
      el("planForm").reset();el("planEditId").value=id;const plan=state.plans.find(x=>x.id===id),preferred=plan?.memberId||el("planMemberFilter").value;refreshPlanMembers(preferred);el("planMember").disabled=Boolean(plan);el("planDialogTitle").textContent=plan?"Ubah Rencana Cicilan":"Tambah Cicilan Custom";if(plan){el("planSequence").value=plan.sequence;el("planType").value=plan.type;el("planDueMonth").value=monthKey(plan.dueMonth)||addMonths(DEFAULT_PROGRAM_START_MONTH,Number(plan.sequence)-1);el("planDue").value=plan.dueLabel;el("planAmount").value=plan.amount;el("planNote").value=plan.note||"";}else{const m=state.members.find(x=>x.id===preferred),sequence=state.plans.filter(p=>p.memberId===preferred).length+1;el("planSequence").value=sequence;el("planType").value=m?.planType||"Custom";el("planDueMonth").value=addMonths(DEFAULT_PROGRAM_START_MONTH,sequence-1);el("planDue").value=m?.tanggalAngsuran||"";}updatePlanBalanceNote();el("planDialog").showModal();
    }
    function openPayment(id="",selectedMemberId="",suggestedAmount=0){
      el("paymentForm").reset();pendingProofFile=null;el("paymentEditId").value=id;el("paymentDate").value=today();el("paymentCategory").value="Cicilan";el("paymentReceiver").value=state.defaultReceiver||"";const p=state.payments.find(x=>x.id===id);refreshPaymentMembers(p?.memberId||selectedMemberId||"");el("paymentMember").disabled=Boolean(p);el("paymentDialogTitle").textContent=p?"Ubah Pembayaran":"Tambah Pembayaran";if(p){el("paymentDate").value=p.date;el("paymentAmount").value=p.amount;el("paymentCategory").value=p.category||"Cicilan";el("paymentMethod").value=p.method;el("paymentReceiver").value=p.receiver||state.defaultReceiver||"";el("paymentNote").value=p.note;el("paymentProofStatus").textContent=p.proofName?`Bukti: ${p.proofName}. Pilih file baru untuk mengganti bukti di R2.`:"Belum ada bukti. JPG, PNG, WebP, atau PDF; maksimal 10 MB.";}else{if(suggestedAmount)el("paymentAmount").value=suggestedAmount;el("paymentProofStatus").textContent=cloudReady?"File otomatis disimpan ke Cloudflare R2.":"Cloudflare belum terhubung.";}updateBalanceNote();el("paymentDialog").showModal();
    }
    function receiptRoundRect(ctx,x,y,width,height,radius){const r=Math.min(radius,width/2,height/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+width-r,y);ctx.quadraticCurveTo(x+width,y,x+width,y+r);ctx.lineTo(x+width,y+height-r);ctx.quadraticCurveTo(x+width,y+height,x+width-r,y+height);ctx.lineTo(x+r,y+height);ctx.quadraticCurveTo(x,y+height,x,y+height-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();}
