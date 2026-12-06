import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { EstadoReserva } from '../common/enums/estado-reserva.enum';
import { Rol } from '../common/enums/rol.enum';
import { EventosService } from '../eventos/eventos.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { CreateReservaDto } from './dto/create-reserva.dto';
import { Reserva } from './entities/reserva.entity';

@Injectable()
export class ReservasService {
  constructor(
    @InjectRepository(Reserva)
    private readonly reservaRepository: Repository<Reserva>,
    private readonly eventosService: EventosService,
    private readonly usuariosService: UsuariosService,
  ) {}

  async create(
    createReservaDto: CreateReservaDto,
    usuarioId: number,
  ): Promise<Reserva> {
    const cantidadPersonas = createReservaDto.cantidadPersonas ?? 1;
    const evento = await this.eventosService.findOne(createReservaDto.eventoId);

    if (!evento.activo) {
      throw new BadRequestException(
        'El evento no está disponible para reservas',
      );
    }

    if (evento.cupos < cantidadPersonas) {
      throw new BadRequestException(
        `No hay suficientes cupos disponibles. Cupos restantes: ${evento.cupos}`,
      );
    }

    const usuario = await this.usuariosService.findOne(usuarioId);
    await this.eventosService.descontarCupos(evento, cantidadPersonas);

    const codigo = `RES-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const reserva = this.reservaRepository.create({
      codigo,
      cantidadPersonas,
      estado: EstadoReserva.CONFIRMADA,
      evento,
      usuario,
    });

    return this.reservaRepository.save(reserva);
  }

  async cancelar(id: number, user: AuthenticatedUser): Promise<Reserva> {
    // Transacción: el cambio de estado y la devolución de cupos se confirman
    // juntos; si algo falla, se revierten ambos.
    return this.reservaRepository.manager.transaction(async (manager) => {
      const relations = { usuario: true, evento: true };
      const reserva = await manager.findOne(Reserva, {
        where: { id },
        relations,
      });

      if (!reserva) {
        throw new NotFoundException(`Reserva con ID ${id} no encontrada`);
      }

      // Autorización: solo el propietario de la reserva o un ADMIN.
      if (user.rol !== Rol.ADMIN && reserva.usuario.id !== user.id) {
        throw new ForbiddenException(
          'No tienes permiso para cancelar esta reserva',
        );
      }

      // UPDATE condicional: solo afecta la fila si todavía no está CANCELADA.
      // Si dos peticiones llegan a la vez, una sola obtiene affected = 1,
      // así los cupos nunca se restauran dos veces.
      const resultado = await manager.update(
        Reserva,
        { id, estado: Not(EstadoReserva.CANCELADA) },
        { estado: EstadoReserva.CANCELADA },
      );

      if (!resultado.affected) {
        throw new BadRequestException('La reserva ya fue cancelada');
      }

      await this.eventosService.restaurarCupos(
        manager,
        reserva.evento.id,
        reserva.cantidadPersonas,
      );

      // Se relee dentro de la transacción para responder con los datos nuevos.
      return manager.findOneOrFail(Reserva, { where: { id }, relations });
    });
  }

  async findAll(): Promise<Reserva[]> {
    return this.reservaRepository.find({
      relations: { usuario: true, evento: true },
      order: { id: 'DESC' },
    });
  }
}
