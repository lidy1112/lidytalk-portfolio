import { Controller, Post, Body, UseGuards, Req, UsePipes, ValidationPipe, HttpCode, HttpStatus, Headers } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiOkResponse, ApiUnauthorizedResponse, ApiNotFoundResponse } from '@nestjs/swagger';
import { LivekitService } from './livekit.service';
import { CallTranslationService } from './call-translation.service';
import { CreateTokenDto } from './dto/create-token.dto';
import { InviteToCallDto } from './dto/invite-to-call.dto';
import { DeclineCallDto } from './dto/decline-call.dto';
import { EndCallDto, StartCallRecordingDto } from './dto/recording-call.dto';
import { StartCallTranslationDto, StopCallTranslationDto } from './dto/call-translation.dto';
import { RateLimit, RateLimitGuard } from '../common/guards/rate-limit.guard';

@ApiTags('livekit')
@Controller('livekit')
export class LivekitController {
  constructor(
    private readonly livekitService: LivekitService,
    private readonly callTranslationService?: CallTranslationService,
  ) {}

  @Post('token')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Generate a join token for a video call room' })
  @ApiOkResponse({
    description: 'The generated token.',
    schema: {
      type: 'object',
      properties: {
        token: { type: 'string' }
      }
    }
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async getToken(
    @Body() createTokenDto: CreateTokenDto,
    @Req() req: any,
  ): Promise<{ token: string }> {
    const token = await this.livekitService.createToken(
      createTokenDto.roomName,
      createTokenDto.participantName,
      req.user.id,
    );
    return { token };
  }

  @Post('invite')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Invite a user to a video call' })
  @ApiOkResponse({ description: 'Invitation sent.' })
  @ApiNotFoundResponse({ description: 'Target user not found.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async inviteToCall(
    @Body() inviteDto: InviteToCallDto,
    @Req() req: any,
  ): Promise<void> {
    const caller = req.user;
    await this.livekitService.inviteToCall(
      caller,
      inviteDto.targetUserId,
      inviteDto.roomName,
      inviteDto.callType,
    );
  }

  @Post('accept')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept a video call' })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async acceptCall(
    @Body() acceptDto: InviteToCallDto,
    @Req() req: any,
  ): Promise<void> {
    await this.livekitService.acceptCall(req.user, acceptDto.targetUserId, acceptDto.roomName, acceptDto.callType);
  }

  @Post('decline')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Decline a video call' })
  @ApiOkResponse({ description: 'Call declined.' })
  @ApiNotFoundResponse({ description: 'Target user not found.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async declineCall(
    @Body() declineDto: DeclineCallDto,
    @Req() req: any,
  ): Promise<void> {
    const decliner = req.user;
    await this.livekitService.declineCall(
      decliner,
      declineDto.callerId,
      declineDto.roomName,
    );
  }

  @Post('recording/start')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Start automatic call recording once participants are connected' })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async startRecording(
    @Body() dto: StartCallRecordingDto,
    @Req() req: any,
  ) {
    return this.livekitService.startRecordingIfReady(
      req.user,
      dto.roomName,
      dto.callType,
      dto.peerUserId,
    );
  }

  @Post('end')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Notify call end and finalize active recording' })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async endCall(
    @Body() dto: EndCallDto,
    @Req() req: any,
  ) {
    return this.livekitService.endCall(req.user, dto.roomName, dto.peerUserId);
  }

  @Post('call-translation/start')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RateLimitGuard)
  @RateLimit({ limit: 20, windowMs: 60_000, keyBy: 'userOrIp' })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Start Pro live voice/video call translation subtitles' })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async startCallTranslation(
    @Body() dto: StartCallTranslationDto,
    @Req() req: any,
  ) {
    return this.callTranslationService!.startForUser(req.user, dto);
  }

  @Post('call-translation/stop')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stop live call translation subtitles for the current user' })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async stopCallTranslation(
    @Body() dto: StopCallTranslationDto,
    @Req() req: any,
  ) {
    return this.callTranslationService!.stopForUser(req.user, dto.roomName);
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Receive signed LiveKit / Egress webhooks' })
  async handleWebhook(
    @Req() req: any,
    @Headers('authorization') authorization?: string,
  ): Promise<{ ok: boolean }> {
    const rawBody =
      typeof req.body === 'string'
        ? req.body
        : Buffer.isBuffer(req.rawBody)
          ? req.rawBody.toString('utf8')
          : JSON.stringify(req.body ?? {});
    await this.livekitService.handleWebhook(rawBody, authorization);
    return { ok: true };
  }
}
