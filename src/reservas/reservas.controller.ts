import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Rol } from '../common/enums/rol.enum';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateReservaDto } from './dto/create-reserva.dto';
import { ReservasService } from './reservas.service';

@ApiTags('Reservas')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('reservas')
export class ReservasController {
  constructor(private readonly reservasService: ReservasService) {}

  @Post()
  @ApiOperation({ summary: 'Crear una reserva para un evento (Usuario JWT)' })
  @ApiResponse({ status: 201, description: 'Reserva confirmada exitosamente' })
  @ApiResponse({
    status: 400,
    description: 'Cupos insuficientes o evento inactivo',
  })
  @ApiResponse({ status: 404, description: 'Evento no encontrado' })
  create(
    @Body() createReservaDto: CreateReservaDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reservasService.create(createReservaDto, user.id);
  }

  // JwtAuthGuard autentica (401) y RolesGuard exige rol USER o ADMIN.
  // La validación de propietario se hace en el servicio (403).
  @Patch(':id/cancelar')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.USER, Rol.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cancelar una reserva y restaurar los cupos (Propietario o ADMIN)',
  })
  @ApiResponse({ status: 200, description: 'Reserva cancelada exitosamente' })
  @ApiResponse({
    status: 400,
    description: 'La reserva ya fue cancelada o el ID no es válido',
  })
  @ApiResponse({ status: 401, description: 'Token JWT ausente o inválido' })
  @ApiResponse({
    status: 403,
    description: 'No eres el propietario de la reserva ni ADMIN',
  })
  @ApiResponse({ status: 404, description: 'Reserva no encontrada' })
  cancelar(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reservasService.cancelar(id, user);
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(Rol.ADMIN)
  @ApiOperation({ summary: 'Listar todas las reservas (Solo ADMIN)' })
  @ApiResponse({ status: 200, description: 'Lista completa de reservas' })
  findAll() {
    return this.reservasService.findAll();
  }
}
