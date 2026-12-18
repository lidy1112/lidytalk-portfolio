import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { VerifySubscriptionDto } from './dto/verify-subscription.dto';
import { SubscriptionsService } from './subscriptions.service';

@ApiTags('subscriptions')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Get('status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get current user Pro subscription entitlement status' })
  @ApiOkResponse({ description: 'Returns current Pro subscription status' })
  async getStatus(@Req() req: any) {
    return this.subscriptionsService.getStatus(req.user.id);
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify Apple or Google subscription purchase and activate Pro' })
  @ApiOkResponse({ description: 'Returns updated Pro subscription status' })
  async verifyPurchase(@Req() req: any, @Body() dto: VerifySubscriptionDto) {
    return this.subscriptionsService.verifyPurchase(req.user.id, dto);
  }
}
