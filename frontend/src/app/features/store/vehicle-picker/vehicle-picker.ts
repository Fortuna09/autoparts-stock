import { Component, computed, input, output, signal } from '@angular/core';
import { GENERIC_VEHICLE, vehiclePhotoUrl, type VehicleList } from '../store.models';

/**
 * "Escolha seu carro": uma vaga de grid por modelo (foto, marca, modelo, geração e quantas
 * peças tem), mais "Todos" e "Genéricos" (peças que servem em qualquer carro).
 * Só apresenta: quem usa decide o que fazer com a escolha (`select`).
 */
@Component({
  selector: 'app-vehicle-picker',
  templateUrl: './vehicle-picker.html',
  styleUrl: './vehicle-picker.css',
})
export class VehiclePicker {
  readonly vehicles = input.required<VehicleList>();
  /** Slug selecionado ("" = todos, "generic" = genéricas). */
  readonly selected = input('');
  readonly select = output<string>();

  protected readonly generic = GENERIC_VEHICLE;
  protected readonly photoUrl = vehiclePhotoUrl;

  /** Vem pronto da API: somar os modelos contaria várias vezes a peça que serve em mais de um. */
  protected readonly totalCount = computed(() => this.vehicles().totalCount);

  /** Fotos que falharam ao carregar: a vaga mostra a sigla da marca no lugar. */
  protected readonly missingPhotos = signal<ReadonlySet<string>>(new Set());

  protected onPhotoError(slug: string): void {
    this.missingPhotos.update((set) => new Set(set).add(slug));
  }

  protected choose(slug: string): void {
    // Clicar no carro já selecionado volta para "todos".
    this.select.emit(slug === this.selected() ? '' : slug);
  }
}
