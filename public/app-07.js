"use strict";
    function receiptFitText(ctx,value,maxWidth,startSize=30,minSize=18,weight=700){const text=String(value||"-");let size=startSize;do{ctx.font=`${weight} ${size}px Arial, sans-serif`;if(ctx.measureText(text).width<=maxWidth||size<=minSize)break;size-=1;}while(size>minSize);return text;}
    function receiptWrappedLines(ctx,value,maxWidth,maxLines=2){const words=String(value||"").trim().split(/\s+/).filter(Boolean),lines=[];let line="";for(const word of words){const candidate=line?`${line} ${word}`:word;if(ctx.measureText(candidate).width<=maxWidth){line=candidate;continue;}if(line)lines.push(line);line=word;if(lines.length===maxLines-1)break;}if(line&&lines.length<maxLines)lines.push(line);if(words.length&&lines.join(" ").length<String(value||"").trim().length){let last=lines.at(-1)||"";while(last&&ctx.measureText(`${last}…`).width>maxWidth)last=last.slice(0,-1);lines[lines.length-1]=`${last.trim()}…`;}return lines;}
    function receiptDateLabel(value){const match=String(value||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!match)return String(value||"-");return new Intl.DateTimeFormat("id-ID",{day:"2-digit",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(`${value}T00:00:00Z`));}
    function receiptPeriodLabel(payment){return payment.period?`Angsuran ke-${payment.period}`:isCustomPayment(payment)?"Pembayaran custom":"Belum menutup periode penuh";}
    function receiptSummary(payment, member) {
      const totalPaid = member ? paymentTotalFor(member.id) : Number(payment.amount || 0);
      const initialCost = initialMemberCost(member);
      const adjustedCost = scheduledObligation(member);
      const remaining = Math.max(0, adjustedCost - totalPaid);
      return {totalPaid, initialCost, adjustedCost, remaining, term: installmentTermLabel(member)};
    }
    function drawReceipt(payment){
      const member=state.members.find(item=>item.id===payment.memberId),summary=receiptSummary(payment,member),canvas=el("receiptCanvas"),ctx=canvas.getContext("2d"),green="#14532d",greenDark="#052e16",greenLight="#dcfce7",ink="#17211b",muted="#657269",line="#dfe7e1";
      ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle=green;ctx.fillRect(0,0,canvas.width,230);
      ctx.save();ctx.globalAlpha=.12;ctx.fillStyle="#ffffff";ctx.beginPath();ctx.arc(970,15,185,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(850,205,105,0,Math.PI*2);ctx.fill();ctx.restore();
      receiptRoundRect(ctx,72,50,94,94,25);ctx.fillStyle="#ffffff";ctx.fill();ctx.fillStyle=greenDark;ctx.font="900 42px Arial, sans-serif";ctx.textAlign="center";ctx.fillText("RT",119,112);
      ctx.textAlign="left";ctx.fillStyle="#ffffff";ctx.font="800 30px Arial, sans-serif";ctx.fillText("RT 01 / RW 14 CENDRAWASIH",194,78);ctx.font="600 22px Arial, sans-serif";ctx.fillText("Panitia Pelaksana Swasembada Hotmix",194,116);ctx.globalAlpha=.82;ctx.fillText("Wilayah Atas • Kwitansi Digital",194,152);ctx.globalAlpha=1;
      receiptRoundRect(ctx,742,162,266,46,23);ctx.fillStyle=greenLight;ctx.fill();ctx.fillStyle=greenDark;ctx.font="800 18px Arial, sans-serif";ctx.textAlign="center";ctx.fillText("PEMBAYARAN TERCATAT",875,192);
      ctx.textAlign="left";ctx.fillStyle=muted;ctx.font="700 20px Arial, sans-serif";ctx.fillText("TOTAL DITERIMA",72,286);ctx.fillStyle=ink;ctx.font="900 62px Arial, sans-serif";ctx.fillText(rupiah(payment.amount),72,367);
      ctx.beginPath();ctx.arc(944,317,44,0,Math.PI*2);ctx.fillStyle=greenLight;ctx.fill();ctx.strokeStyle=green;ctx.lineWidth=8;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(923,317);ctx.lineTo(939,333);ctx.lineTo(968,299);ctx.stroke();
      ctx.strokeStyle=line;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(72,413);ctx.lineTo(1008,413);ctx.stroke();
      receiptRoundRect(ctx,56,444,968,478,28);ctx.fillStyle="#fbfdfb";ctx.fill();ctx.strokeStyle=line;ctx.lineWidth=2;ctx.stroke();
      const rows=[["Tanggal pembayaran",receiptDateLabel(payment.date)],["ID transaksi",payment.id],["Nama anggota",member?.nama||"Anggota dihapus"],["Nomor rumah",member?.noRumah||"-"],["Kategori",isCustomPayment(payment)?"Custom Pembayaran":"Cicilan"],["Periode angsuran",receiptPeriodLabel(payment)],["Lama angsuran",summary.term],["Metode pembayaran",payment.method||"-"],["Diterima oleh",payment.receiver||state.defaultReceiver||"Bendahara"]];
      let y=494;for(const [label,value] of rows){ctx.textAlign="left";ctx.fillStyle=muted;ctx.font="600 19px Arial, sans-serif";ctx.fillText(label,92,y);ctx.textAlign="right";ctx.fillStyle=ink;const text=receiptFitText(ctx,value,520,25,17,700);ctx.fillText(text,988,y);if(y<870){ctx.strokeStyle="#e8eeea";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(92,y+20);ctx.lineTo(988,y+20);ctx.stroke();}y+=48;}
      receiptRoundRect(ctx,56,948,968,142,24);ctx.fillStyle="#f0fdf4";ctx.fill();ctx.strokeStyle="#cbe7d3";ctx.lineWidth=2;ctx.stroke();
      const financials = [
        ["TOTAL KEWAJIBAN AWAL", summary.initialCost],
        ["TOTAL BIAYA DISESUAIKAN", summary.adjustedCost],
        ["TOTAL SUDAH MENGANGSUR", summary.totalPaid],
        ["SISA TAGIHAN", summary.remaining],
      ];
      const slotWidth = 968 / financials.length;
      financials.forEach(([label, value], index) => {
        const left = 56 + index * slotWidth;
        const center = left + slotWidth / 2;
        if (index > 0) {
          ctx.strokeStyle = "#cbe7d3";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(left, 972);
          ctx.lineTo(left, 1066);
          ctx.stroke();
        }
        ctx.textAlign = "center";
        ctx.fillStyle = muted;
        ctx.fillText(receiptFitText(ctx, label, slotWidth - 20, 15, 11, 700), center, 992);
        ctx.fillStyle = index === financials.length - 1 ? greenDark : ink;
        ctx.fillText(receiptFitText(ctx, rupiah(value), slotWidth - 20, 25, 17, 800), center, 1044);
      });
      ctx.textAlign="left";receiptRoundRect(ctx,56,1115,968,90,20);ctx.fillStyle="#f7faf8";ctx.fill();ctx.fillStyle=greenDark;ctx.font="800 18px Arial, sans-serif";ctx.fillText(payment.note?"CATATAN":"INFORMASI",84,1146);ctx.fillStyle=ink;ctx.font="500 19px Arial, sans-serif";const note=payment.note||"Kwitansi dibuat otomatis dari data pembayaran yang tercatat oleh panitia.";receiptWrappedLines(ctx,note,900,1).forEach(text=>ctx.fillText(text,84,1180));
      ctx.fillStyle=muted;ctx.font="500 18px Arial, sans-serif";ctx.fillText("Dokumen ini bukan bukti transfer bank. Simpan bersama bukti pembayaran asli.",72,1252);ctx.fillStyle=green;ctx.fillRect(72,1290,132,5);ctx.fillStyle=ink;ctx.font="800 20px Arial, sans-serif";ctx.fillText("PANITIA PELAKSANA SWASEMBADA HOTMIX",72,1322);ctx.textAlign="right";ctx.fillStyle=muted;ctx.font="600 18px Arial, sans-serif";ctx.fillText(`v${APP_VERSION}`,1008,1322);ctx.textAlign="left";return canvas;
    }
    function receiptFileName(payment){const member=state.members.find(item=>item.id===payment.memberId),house=member?.noRumah||"warga";return `Kwitansi_${payment.id}_${house}.png`.replace(/[\\/:*?"<>|]+/g,"-");}
    function receiptShareText(payment){const member=state.members.find(item=>item.id===payment.memberId),summary=receiptSummary(payment,member);return `Kwitansi Pembayaran Swasembada Hotmix\n\nNama: *${member?.nama||"Anggota"}*\nNo. Rumah: *${member?.noRumah||"-"}*\nNominal diterima: *${rupiah(payment.amount)}*\nPeriode: *${receiptPeriodLabel(payment)}*\nLama angsuran: *${summary.term}*\nTotal sudah mengangsur: *${rupiah(summary.totalPaid)}*\nTotal kewajiban awal (biaya awal): *${rupiah(summary.initialCost)}*\nTotal biaya disesuaikan: *${rupiah(summary.adjustedCost)}*\nSisa tagihan: *${rupiah(summary.remaining)}*\nID Transaksi: *${payment.id}*\n\nKwitansi gambar telah diunduh. Mohon lampirkan dan simpan sebagai bukti pencatatan pembayaran.`;}
    function receiptCanvasBlob(){return new Promise((resolve,reject)=>el("receiptCanvas").toBlob(blob=>blob?resolve(blob):reject(new Error("Gambar kwitansi gagal dibuat.")),"image/png",.96));}
    function saveReceiptBlob(blob,payment){const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download=receiptFileName(payment);document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
    function openReceipt(id){const payment=state.payments.find(item=>item.id===id);if(!payment){toast("Transaksi pembayaran tidak ditemukan.",true);return;}const member=state.members.find(item=>item.id===payment.memberId);el("receiptPaymentId").value=payment.id;el("shareReceiptBtn").disabled=!whatsappNumber(member?.noHp);drawReceipt(payment);el("receiptDialog").showModal();}
    async function downloadReceipt(){const payment=state.payments.find(item=>item.id===el("receiptPaymentId").value);if(!payment)return;try{saveReceiptBlob(await receiptCanvasBlob(),payment);toast("Kwitansi PNG berhasil diunduh.");}catch(error){toast(error.message,true);}}
    async function shareReceipt(){const payment=state.payments.find(item=>item.id===el("receiptPaymentId").value);if(!payment)return;const member=state.members.find(item=>item.id===payment.memberId),phone=whatsappNumber(member?.noHp);if(!phone){toast("Nomor WhatsApp anggota belum tersedia atau tidak valid.",true);return;}const message=receiptShareText(payment),url=`https://wa.me/${phone}?text=${encodeURIComponent(message)}`,chatWindow=window.open(url,"_blank");if(chatWindow)chatWindow.opener=null;try{const blob=await receiptCanvasBlob();saveReceiptBlob(blob,payment);if(!chatWindow)window.location.href=url;toast("Chat WhatsApp anggota dibuka dan kwitansi PNG diunduh. Lampirkan file tersebut pada pesan.");}catch(error){toast(`Kwitansi belum dapat disiapkan: ${error.message}`,true);}}
