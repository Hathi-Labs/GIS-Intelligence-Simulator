/**
 * The Cockpit utility disclosure: which of the Display and Radio popovers is
 * open (at most one), published to the store CockpitUtilityControls renders,
 * the launchers' toggle actions on that store, and the listeners that close
 * it. The Cockpit coordinator builds and owns it, so Display opens and closes
 * whether or not the application has a Radio layer.
 */
export class CockpitUtilityDisclosure {
  /**
   * @param {object} options
   * @param {object} [options.elements] `_cockpitUtilityControls`,
   *   `_cockpitDisplayToggleBtn` and `_cockpitRadioToggleBtn`.
   * @param {object|null} [options.store] The store CockpitUtilityControls
   *   reads: `publishUtility()`, `connect()` and `detach()`.
   * @param {object} options.actions `setSignalCollapsed`,
   *   `revealStyleParameters`, `isCockpitActive`, `signalUserCollapsed` and
   *   `layoutCockpit`.
   */
  constructor({ elements = {}, store = null, actions }) {
    Object.assign(this, elements);
    this.store = store;
    this.actions = actions;
    this.destroyed = false;
    this.listeners = new AbortController();
    this._cockpitDisclosure = { display: false, radio: false };
    this._storeToken = null;
    bindCockpitUtilityDisclosure.call(this);
  }

  listen(target, type, handler, options = {}) {
    target?.addEventListener(type, handler, {
      ...options,
      signal: this.listeners.signal,
    });
  }

  /** Revoke the listeners and the store actions; later calls do nothing. */
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.listeners.abort();
    if (this._storeToken) this.store.detach(this._storeToken);
    this._storeToken = null;
  }
}

/** Bind the disclosure using a CockpitUtilityDisclosure receiver. */
function bindCockpitUtilityDisclosure() {
  const setCockpitDisclosure = (
    kind,
    expanded,
    { returnFocus = false } = {},
  ) => {
    if (this.destroyed) return;
    const displayOpen = kind === 'display' && Boolean(expanded);
    const radioOpen = kind === 'radio' && Boolean(expanded);
    if (displayOpen || radioOpen) this.actions.setSignalCollapsed(true);
    this._cockpitDisclosure = { display: displayOpen, radio: radioOpen };
    this.store?.publishUtility({ ...this._cockpitDisclosure });
    if (displayOpen) this.actions.revealStyleParameters();
    if (!expanded && returnFocus) {
      // The desktop cockpit hides the launchers' toggles behind its rail, so
      // focus goes to whichever of the two is shown.
      const toggle =
        kind === 'display'
          ? this._cockpitDisplayToggleBtn
          : this._cockpitRadioToggleBtn;
      const railItem = toggle?.ownerDocument?.querySelector?.(
        `[data-cockpit-rail-item="${kind}"]`,
      );
      (toggle?.getClientRects?.().length ? toggle : railItem || toggle)?.focus({
        preventScroll: true,
      });
    }
    if (
      !displayOpen &&
      !radioOpen &&
      this.actions.isCockpitActive() &&
      !this.actions.signalUserCollapsed()
    ) {
      this.actions.setSignalCollapsed(false);
    }
    this.actions.layoutCockpit();
  };
  this._setCockpitDisclosure = setCockpitDisclosure;
  /** @param {'display'|'radio'} kind @returns {boolean} Whether it is open. */
  this._cockpitDisclosureOpen = (kind) =>
    Boolean(this._cockpitDisclosure?.[kind]);
  this.listen(globalThis.document, 'pointerdown', (event) => {
    if (
      !this._cockpitUtilityControls ||
      event.target?.closest?.('#cockpit-utility-controls')
    )
      return;
    if (event.target?.closest?.('.cockpit-vision-controls')) return;
    if (event.target?.closest?.('#left-panel-stack, #cockpit-context')) return;
    setCockpitDisclosure('display', false);
    setCockpitDisclosure('radio', false);
  });
  this.listen(
    globalThis.document,
    'keydown',
    (event) => {
      if (event.key !== 'Escape') return;
      const displayOpen = this._cockpitDisclosureOpen('display');
      const radioOpen = this._cockpitDisclosureOpen('radio');
      if (!displayOpen && !radioOpen) return;
      const nestedPanel = event.target?.closest?.(
        '.panel-collapsible:not(.collapsed), #param-slider-panel:not(.collapsed)',
      );
      if (nestedPanel) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const kind = displayOpen ? 'display' : 'radio';
      const disclosure = displayOpen
        ? this._cockpitDisplayToggleBtn
        : this._cockpitRadioToggleBtn;
      const escapedFromDisclosure =
        event.target === disclosure || disclosure?.contains?.(event.target);
      setCockpitDisclosure(kind, false, {
        returnFocus: !escapedFromDisclosure,
      });
      if (escapedFromDisclosure) disclosure?.blur?.();
    },
    { capture: true },
  );
  this.listen(globalThis.window, 'gev:cockpit-mode-changed', (event) => {
    if (event?.detail?.active) return;
    setCockpitDisclosure('display', false);
    setCockpitDisclosure('radio', false);
  });
  this.listen(globalThis.window, 'gev:cockpit-signal-expanded', () => {
    setCockpitDisclosure('display', false);
  });
  // CockpitUtilityControls' launchers, collapse buttons and rail items call
  // these through the store.
  this._storeToken =
    this.store?.connect?.({
      toggleCockpitRadio: () =>
        setCockpitDisclosure('radio', !this._cockpitDisclosureOpen('radio')),
      /**
       * Open or close the cockpit's Display or Radio panel; opening one
       * closes the other.
       * @param {'display'|'radio'} kind
       * @param {{ returnFocus?: boolean }} [options]
       */
      toggleCockpitUtility: (kind, { returnFocus = false } = {}) => {
        const open = !this._cockpitDisclosureOpen(kind);
        setCockpitDisclosure(kind, open, {
          returnFocus: !open && returnFocus,
        });
      },
    }) ?? null;
}
