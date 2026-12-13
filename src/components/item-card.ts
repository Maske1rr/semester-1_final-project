// Custom Element карточки предложения. R2, R7.
import { CATEGORY_LABELS, FEATURE_LABEL } from '../domain/rules.ts'
import type { CatalogItem } from '../models/types.ts'

const template = document.createElement('template')
template.innerHTML = `
  <style>
    :host {
      display: block;
      height: 100%;
    }

    .card {
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 100%;
      height: 100%;
      padding: 12px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius);
      background: var(--color-surface);
      color: var(--color-text);
      font: inherit;
      text-align: left;
      cursor: pointer;
      transition: border-color 0.2s;
    }

    .card:hover {
      border-color: var(--color-accent);
    }

    .card:focus-visible {
      outline: 3px solid var(--color-accent);
      outline-offset: 2px;
    }

    .card[aria-pressed='true'] {
      border-color: var(--color-accent);
      box-shadow: inset 0 0 0 1px var(--color-accent);
    }

    .card__category {
      color: var(--color-accent-dark);
      font-size: 0.85rem;
    }

    .card__title {
      font-weight: 600;
    }

    .card__feature,
    .card__remaining {
      color: var(--color-muted);
    }

    @media (prefers-reduced-motion: reduce) {
      .card {
        transition: none;
      }
    }
  </style>
  <button class="card" type="button" aria-pressed="false">
    <span class="card__category"></span>
    <span class="card__title"></span>
    <span class="card__feature"></span>
    <span class="card__remaining"></span>
  </button>
`

export class ItemCard extends HTMLElement {
  private currentItem: CatalogItem | null = null
  private isSelected = false
  private button: HTMLButtonElement

  constructor() {
    super()
    const shadow = this.attachShadow({ mode: 'open' })
    shadow.append(template.content.cloneNode(true))
    const button = shadow.querySelector('button')
    if (button === null) {
      throw new Error('В шаблоне карточки нет кнопки')
    }
    this.button = button
  }

  get item(): CatalogItem | null {
    return this.currentItem
  }

  set item(value: CatalogItem | null) {
    this.currentItem = value
    this.render()
  }

  get selected(): boolean {
    return this.isSelected
  }

  set selected(value: boolean) {
    this.isSelected = value
    this.render()
  }

  connectedCallback(): void {
    this.button.addEventListener('click', this.handleClick)
    this.render()
  }

  disconnectedCallback(): void {
    this.button.removeEventListener('click', this.handleClick)
  }

  private handleClick = (): void => {
    if (this.currentItem === null) {
      return
    }
    this.dispatchEvent(
      new CustomEvent('item-select', {
        detail: { id: this.currentItem.id },
        bubbles: true,
        composed: true,
      }),
    )
  }

  private setText(selector: string, text: string): void {
    const element = this.button.querySelector(selector)
    if (element !== null) {
      element.textContent = text
    }
  }

  private render(): void {
    this.button.setAttribute('aria-pressed', String(this.isSelected))
    const item = this.currentItem
    if (item === null) {
      return
    }
    this.setText('.card__category', CATEGORY_LABELS[item.category])
    this.setText('.card__title', item.title)
    this.setText('.card__feature', `${FEATURE_LABEL}: ${item.feature}`)
    this.setText('.card__remaining', `Свободно: ${item.remaining} из ${item.capacity}`)
  }
}

if (customElements.get('item-card') === undefined) {
  customElements.define('item-card', ItemCard)
}
