import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AuthUserPayload,
  CurrentUser,
} from '../common/auth/current-user.decorator';
import {
  CreateAddressDto,
  UpdateAddressDto,
  UpdateProfileDto,
  UpsertPayoutPreferenceDto,
} from './dto/users.dto';
import { UsersService } from './users.service';

@ApiTags('Users (Self-Service)')
@ApiBearerAuth()
@Controller('users/me')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Patch()
  @ApiOperation({ summary: 'Update current user profile or password' })
  updateProfile(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateMyProfile(user.id, dto);
  }

  @Get('addresses')
  @ApiOperation({ summary: 'List current user shipping addresses' })
  listAddresses(@CurrentUser() user: AuthUserPayload) {
    return this.usersService.listMyAddresses(user.id);
  }

  @Post('addresses')
  @ApiOperation({ summary: 'Create a shipping address' })
  createAddress(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: CreateAddressDto,
  ) {
    return this.usersService.createMyAddress(user.id, dto);
  }

  @Patch('addresses/:id')
  @ApiOperation({ summary: 'Update a shipping address' })
  updateAddress(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.usersService.updateMyAddress(user.id, id, dto);
  }

  @Delete('addresses/:id')
  @ApiOperation({ summary: 'Delete a shipping address' })
  deleteAddress(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
  ) {
    return this.usersService.deleteMyAddress(user.id, id);
  }

  @Get('payout-preference')
  @ApiOperation({ summary: 'Get saved payout preference' })
  getPayoutPreference(@CurrentUser() user: AuthUserPayload) {
    return this.usersService.getMyPayoutPreference(user.id);
  }

  @Put('payout-preference')
  @ApiOperation({ summary: 'Save or update default payout destination' })
  upsertPayoutPreference(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: UpsertPayoutPreferenceDto,
  ) {
    return this.usersService.upsertMyPayoutPreference(user.id, dto);
  }
}
