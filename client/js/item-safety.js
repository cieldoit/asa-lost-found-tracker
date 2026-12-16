(function () {
  'use strict';
  let selected = null;
  function createDialog() {
    let dialog = document.getElementById('asaItemSafetyDialog');
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.id = 'asaItemSafetyDialog';
    dialog.style.cssText = 'width:min(440px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;border:1px solid #dce2e8;border-radius:18px;padding:24px;color:#182333;background:white;box-shadow:0 16px 50px #10182838;font:inherit';
    dialog.innerHTML = '<form><h2 style="margin:0 0 8px;font-size:22px">Flag item for review</h2><p>Tell administrators about a concern with this post.</p><label style="display:block;margin:16px 0 6px">Reason</label><select required name="type" aria-label="Reason" style="width:100%;padding:10px;border:1px solid #bbc5d1;border-radius:8px;font:inherit"><option value="">Choose a reason</option><option value="inappropriate-item">Inappropriate item or content</option><option value="suspected-fake">Suspected fake item report</option></select><label style="display:block;margin:12px 0 6px">Details<textarea required name="reason" maxlength="1000" rows="4" placeholder="Explain what concerns you" style="width:100%;padding:10px;border:1px solid #bbc5d1;border-radius:8px;font:inherit"></textarea></label><p role="status" aria-live="polite" style="color:#b42318"></p><div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px"><button type="button" data-cancel>Cancel</button><button type="submit" style="background:#1a5c2a;color:white">Send flag</button></div></form>';
    document.body.append(dialog);
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
    dialog.querySelector('form').onsubmit = async event => {
      event.preventDefault();
      const form = event.currentTarget, button = form.querySelector('[type=submit]'), status = form.querySelector('[role=status]');
      button.disabled = true; status.textContent = '';
      try {
        const data = new FormData(form);
        const response = await fetch('/api/items/' + encodeURIComponent(selected) + '/flag', {
          method:'POST', headers:{'Content-Type':'application/json', Authorization:'Bearer ' + Auth.getToken()},
          body:JSON.stringify({type:data.get('type'), reason:String(data.get('reason')).trim()})
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Could not send flag.');
        dialog.close();
        if (typeof showToast === 'function') showToast('success','Flag sent','Administrators will review your concern.');
      } catch (error) { status.textContent = error.message; }
      finally { button.disabled = false; }
    };
    return dialog;
  }
  function attach(id) {
    const area = document.querySelector('#itemModal .modal-info-sec');
    if (!area) return;
    let button = area.querySelector('[data-flag-item]');
    if (!button) {
      button = document.createElement('button');
      button.type = 'button'; button.dataset.flagItem = '';
      button.textContent = 'Flag inappropriate or fake post';
      button.style.cssText = 'margin-top:10px;border:1px solid #e2b4ae;color:#9d3027;background:#fff5f3;border-radius:10px;padding:10px 14px;cursor:pointer;font:inherit;font-weight:600';
      area.append(button);
    }
    button.hidden = !/^\d+$/.test(String(id || ''));
    button.onclick = () => {
      selected = id;
      const dialog = createDialog();
      dialog.querySelector('form').reset();
      dialog.querySelector('[role=status]').textContent = '';
      dialog.showModal();
    };
  }
  window.ASAItemSafety = {attach};
})();
