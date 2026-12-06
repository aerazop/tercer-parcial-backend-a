import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const host = configService.get<string>('DB_HOST', 'localhost');
        const esLocal = ['localhost', '127.0.0.1'].includes(host);

        return {
          type: 'mysql',
          // En producción: host y puerto de la Public Network (TCP Proxy) de Railway.
          host,
          // MySQL 8 exige un canal cifrado para autenticar por red pública. Railway
          // usa un certificado autofirmado: se cifra, pero no se valida la CA.
          ssl: esLocal ? undefined : { rejectUnauthorized: false },
          // Las variables de entorno llegan como texto: se convierte a número.
          port: Number(configService.get('DB_PORT', 3306)),
          username: configService.get<string>('DB_USERNAME', 'root'),
          password: configService.get<string>('DB_PASSWORD', ''),
          database: configService.get<string>('DB_NAME', 'parcial_eventos_db'),
          autoLoadEntities: true,
          synchronize: configService.get<string>('DB_SYNC') === 'true',
          logging: configService.get<string>('DB_LOGGING') === 'true',
        } as const;
      },
    }),
  ],
})
export class DatabaseModule {}
